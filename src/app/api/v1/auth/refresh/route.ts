import { NextRequest, NextResponse } from "next/server";
import { REFRESH_COOKIE_NAME } from "@/lib/auth";
import { attachAuthCookies } from "@/lib/auth-cookies";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import {
  signAccessToken,
  signRefreshToken,
  verifyToken,
} from "@/lib/security";
import { refreshSchema } from "@/lib/validators/auth";

/**
 * POST /api/v1/auth/refresh
 * Issues a fresh access & refresh token pair using a valid refresh token.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = refreshSchema.parse(body ?? {});

    const refreshToken =
      parsed.refreshToken ?? request.cookies.get(REFRESH_COOKIE_NAME)?.value;

    if (!refreshToken) {
      throw new ApiError(401, "NO_REFRESH_TOKEN", "Refresh token is required.");
    }

    let payload;
    try {
      payload = await verifyToken(refreshToken, "refresh");
    } catch {
      throw new ApiError(
        401,
        "INVALID_REFRESH_TOKEN",
        "Invalid or expired refresh token."
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true, isActive: true },
    });

    if (!user || !user.isActive) {
      throw new ApiError(401, "USER_INACTIVE", "Account not found or inactive.");
    }

    const role = user.role === "admin" ? "admin" : "user";
    const tokenPayload = {
      sub: user.id,
      email: user.email,
      role: role as "user" | "admin",
    };

    const [newAccessToken, newRefreshToken] = await Promise.all([
      signAccessToken(tokenPayload),
      signRefreshToken(tokenPayload),
    ]);

    const response = NextResponse.json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });

    return attachAuthCookies(response, newAccessToken, newRefreshToken);
  } catch (error) {
    return handleApiError(error);
  }
}
