import { randomInt, randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * POST /api/v1/admin/matches/[id]/approve
 * Approves a match and issues a one-time 6-digit PIN + QR pickup token.
 */
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireAdmin(request);
    const { id } = await context.params;

    const match = await prisma.itemMatch.findUnique({
      where: { id },
      include: {
        lostItem: true,
        foundItem: { include: { zone: true } },
        handoverToken: true,
      },
    });

    if (!match) {
      throw new ApiError(404, "MATCH_NOT_FOUND", "Match not found.");
    }

    if (match.handoverToken) {
      return NextResponse.json({
        matchStatus: match.status,
        handoverToken: match.handoverToken,
      });
    }

    const pinCode = String(randomInt(100000, 999999));
    const qrPayload = randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const handoverToken = await prisma.$transaction(async (tx) => {
      await tx.itemMatch.update({
        where: { id },
        data: { status: "approved" },
      });

      await tx.item.updateMany({
        where: { id: { in: [match.lostItemId, match.foundItemId] } },
        data: { status: "pending_pickup" },
      });

      const token = await tx.handoverToken.create({
        data: {
          matchId: id,
          pinCode,
          qrPayload,
          approvedBy: admin.id,
          expiresAt,
        },
      });

      await tx.notification.create({
        data: {
          userId: match.lostItem.reporterId,
          title: "Claim Approved — Ready for Pickup!",
          message: `Your claim for "${match.lostItem.title}" is approved. Pick it up at ${match.foundItem.zone.name} (${match.foundItem.zone.deskLocation}) with PIN: ${pinCode}.`,
          type: "pickup_ready",
          relatedMatchId: id,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          actorType: "admin",
          action: "MATCH_APPROVED",
          entityType: "ItemMatch",
          entityId: id,
          metadata: JSON.stringify({ handoverTokenId: token.id }),
        },
      });

      return token;
    });

    return NextResponse.json({
      matchStatus: "approved",
      handoverToken: {
        id: handoverToken.id,
        pinCode: handoverToken.pinCode,
        qrPayload: handoverToken.qrPayload,
        expiresAt: handoverToken.expiresAt.toISOString(),
        redeemedAt: null,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
