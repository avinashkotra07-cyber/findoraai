import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { serializeMatch } from "@/lib/serializers/match";

const ZONE_SELECT = {
  id: true,
  name: true,
  buildingCode: true,
  deskLocation: true,
} as const;

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/matches/[id]
 * Returns a single match with its verification status and handover pass (if approved).
 */
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;

    const match = await prisma.itemMatch.findUnique({
      where: { id },
      include: {
        lostItem: { include: { zone: { select: ZONE_SELECT } } },
        foundItem: { include: { zone: { select: ZONE_SELECT } } },
        verifications: { orderBy: { createdAt: "desc" } },
        handoverToken: true,
      },
    });

    if (!match) {
      throw new ApiError(404, "MATCH_NOT_FOUND", "Match not found.");
    }

    const isParticipant =
      user.role === "admin" ||
      match.lostItem.reporterId === user.id ||
      match.foundItem.reporterId === user.id;

    if (!isParticipant) {
      throw new ApiError(403, "FORBIDDEN", "Access denied to this match.");
    }

    return NextResponse.json({ match: serializeMatch(match, user) });
  } catch (error) {
    return handleApiError(error);
  }
}
