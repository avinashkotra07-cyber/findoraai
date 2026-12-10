import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";

const redeemSchema = z
  .object({
    pinCode: z.string().trim().length(6).optional(),
    qrPayload: z.string().trim().min(10).optional(),
  })
  .refine((d) => Boolean(d.pinCode || d.qrPayload), {
    message: "Provide either a 6-digit pinCode or qrPayload.",
  });

/**
 * POST /api/v1/admin/handover/redeem
 * Validates a one-time PIN or QR payload and marks the matched items as recovered.
 */
export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);

    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = redeemSchema.parse(body);

    const token = await prisma.handoverToken.findFirst({
      where: parsed.qrPayload
        ? { qrPayload: parsed.qrPayload }
        : { pinCode: parsed.pinCode },
      include: {
        match: {
          include: { lostItem: true, foundItem: true },
        },
      },
    });

    if (!token) {
      throw new ApiError(404, "TOKEN_NOT_FOUND", "Invalid pickup PIN or QR code.");
    }

    if (token.redeemedAt) {
      throw new ApiError(
        409,
        "TOKEN_ALREADY_REDEEMED",
        "This pickup code has already been redeemed."
      );
    }

    if (token.expiresAt.getTime() < Date.now()) {
      throw new ApiError(410, "TOKEN_EXPIRED", "This pickup code has expired.");
    }

    const redeemedAt = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.handoverToken.update({
        where: { id: token.id },
        data: { redeemedAt },
      });

      await tx.item.updateMany({
        where: {
          id: { in: [token.match.lostItemId, token.match.foundItemId] },
        },
        data: { status: "recovered" },
      });

      await tx.notification.create({
        data: {
          userId: token.match.lostItem.reporterId,
          title: "Item Recovered!",
          message: `Your item "${token.match.lostItem.title}" has been marked as recovered. Thank you for using Findora AI!`,
          type: "system",
          relatedMatchId: token.matchId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          actorType: "admin",
          action: "HANDOVER_REDEEMED",
          entityType: "HandoverToken",
          entityId: token.id,
          metadata: JSON.stringify({ matchId: token.matchId }),
        },
      });
    });

    return NextResponse.json({
      message: "Handover completed. Item marked as recovered.",
      matchId: token.matchId,
      redeemedAt: redeemedAt.toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
