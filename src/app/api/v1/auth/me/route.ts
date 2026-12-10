import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/errors";

/**
 * GET /api/v1/auth/me
 * Returns the currently authenticated user's profile.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
