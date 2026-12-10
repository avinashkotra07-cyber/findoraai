import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * POST /api/v1/admin/matches/[id]/reject
 * Rejects a match candidate and re-opens the items for future matching.
 */
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireAdmin(request);
    const { id } = await context.params;

    const match = await prisma.itemMatch.findUnique({
      where: { id },
      include: { lostItem: true },
    });

    if (!match) {
      throw new ApiError(404, "MATCH_NOT_FOUND", "Match not found.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.itemMatch.update({
        where: { id },
        data: { status: "rejected" },
      });

      await tx.item.updateMany({
        where: {
          id: { in: [match.lostItemId, match.foundItemId] },
          status: "matched",
        },
        data: { status: "open" },
      });

      await tx.notification.create({
        data: {
          userId: match.lostItem.reporterId,
          title: "Match Claim Rejected",
          message: `The claim for "${match.lostItem.title}" was not approved by the security desk.`,
          type: "system",
          relatedMatchId: id,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          actorType: "admin",
          action: "MATCH_REJECTED",
          entityType: "ItemMatch",
          entityId: id,
        },
      });
    });

    return NextResponse.json({ matchStatus: "rejected" });
  } catch (error) {
    return handleApiError(error);
  }
}
