import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handleApiError } from "@/lib/errors";

/**
 * GET /api/v1/admin/analytics
 * Returns campus-wide Lost & Found metrics and category/zone breakdowns.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);

    const [
      totalLost,
      totalFound,
      recoveredItems,
      pendingPickup,
      activeMatches,
      verifiedQueue,
      categoryCounts,
      zones,
    ] = await Promise.all([
      prisma.item.count({ where: { type: "lost" } }),
      prisma.item.count({ where: { type: "found" } }),
      prisma.item.count({ where: { status: "recovered" } }),
      prisma.item.count({ where: { status: "pending_pickup" } }),
      prisma.itemMatch.count({
        where: { status: { in: ["suggested", "verifying", "verified"] } },
      }),
      prisma.itemMatch.count({ where: { status: "verified" } }),
      prisma.item.groupBy({
        by: ["category"],
        _count: { category: true },
      }),
      prisma.zone.findMany({
        select: {
          id: true,
          name: true,
          _count: { select: { items: true } },
        },
      }),
    ]);

    const totalItems = totalLost + totalFound;
    const recoveryRate =
      totalItems > 0 ? Math.round((recoveredItems / totalItems) * 100) : 0;

    return NextResponse.json({
      summary: {
        totalItems,
        totalLost,
        totalFound,
        recoveredItems,
        pendingPickup,
        activeMatches,
        verifiedQueue,
        recoveryRate,
      },
      byCategory: categoryCounts.map((c) => ({
        category: c.category,
        count: c._count.category,
      })),
      byZone: zones.map((z) => ({
        zone: z.name,
        count: z._count.items,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
