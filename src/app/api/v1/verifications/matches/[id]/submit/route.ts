import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { submitVerificationAnswers } from "@/lib/agents/workflow";
import { requireAuth } from "@/lib/auth";
import { ApiError, handleApiError } from "@/lib/errors";

const submitAnswersSchema = z.object({
  answers: z.record(z.string(), z.string().trim().min(1)),
});

type RouteContext = { params: Promise<{ id: string }> };

/**
 * POST /api/v1/verifications/matches/[id]/submit
 * Evaluates the owner's challenge answers using the AI grading agent.
 */
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;

    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = submitAnswersSchema.parse(body);
    const outcome = await submitVerificationAnswers(
      id,
      user.id,
      user.role,
      parsed.answers
    );

    return NextResponse.json(outcome);
  } catch (error) {
    return handleApiError(error);
  }
}
