import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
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
 * GET /api/v1/matches
 * Returns AI-detected matches relevant to the current user (or all matches for admins).
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);

    const matches = await prisma.itemMatch.findMany({
      where:
        user.role === "admin"
          ? undefined
          : {
              OR: [
                { lostItem: { reporterId: user.id } },
                { foundItem: { reporterId: user.id } },
              ],
            },
      include: {
        lostItem: { include: { zone: { select: ZONE_SELECT } } },
        foundItem: { include: { zone: { select: ZONE_SELECT } } },
        verifications: { orderBy: { createdAt: "desc" } },
        handoverToken: true,
      },
      orderBy: [{ overallConfidence: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({
      matches: matches.map((m) => serializeMatch(m, user)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
