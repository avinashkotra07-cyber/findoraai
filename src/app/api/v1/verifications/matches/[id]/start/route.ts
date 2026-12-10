import { NextRequest, NextResponse } from "next/server";
import { startVerificationChallenge } from "@/lib/agents/workflow";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * POST /api/v1/verifications/matches/[id]/start
 * Generates AI ownership challenge questions for the lost-item owner.
 */
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;

    const challenge = await startVerificationChallenge(id, user.id, user.role);
    return NextResponse.json(challenge);
  } catch (error) {
    return handleApiError(error);
  }
}
