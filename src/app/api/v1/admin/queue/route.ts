import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handleApiError } from "@/lib/errors";
import { serializeMatch } from "@/lib/serializers/match";

const ZONE_SELECT = {
  id: true,
  name: true,
  buildingCode: true,
  deskLocation: true,
} as const;

/**
 * GET /api/v1/admin/queue
 * Admin-only endpoint returning matches prioritized by verification status.
 */
export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);

    const matches = await prisma.itemMatch.findMany({
      where: {
        status: { in: ["verified", "verifying", "suggested", "approved"] },
      },
      include: {
        lostItem: { include: { zone: { select: ZONE_SELECT } } },
        foundItem: { include: { zone: { select: ZONE_SELECT } } },
        verifications: { orderBy: { createdAt: "desc" } },
        handoverToken: true,
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    return NextResponse.json({
      queue: matches.map((m) => serializeMatch(m, admin)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
