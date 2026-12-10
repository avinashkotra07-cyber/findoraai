import { NextRequest, NextResponse } from "next/server";
import { attachAuthCookies } from "@/lib/auth-cookies";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  signAccessToken,
  signRefreshToken,
  verifyPassword,
} from "@/lib/security";
import { loginSchema } from "@/lib/validators/auth";

/**
 * POST /api/v1/auth/login
 * Authenticates an existing user and sets JWT cookies + returns tokens.
 */
export async function POST(request: NextRequest) {
  try {
    const clientIp = request.headers.get("x-forwarded-for") ?? "local";
    const rate = checkRateLimit(`login:${clientIp}`, 15, 60_000);
    if (!rate.allowed) {
      throw new ApiError(429, "RATE_LIMITED", "Too many login attempts.");
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: parsed.email },
    });

    if (!user || !verifyPassword(parsed.password, user.passwordHash)) {
      throw new ApiError(
        401,
        "INVALID_CREDENTIALS",
        "Invalid email or password."
      );
    }

    if (!user.isActive) {
      throw new ApiError(403, "ACCOUNT_DISABLED", "This account is disabled.");
    }

    const role = user.role === "admin" ? "admin" : "user";
    const tokenPayload = {
      sub: user.id,
      email: user.email,
      role: role as "user" | "admin",
    };

    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(tokenPayload),
      signRefreshToken(tokenPayload),
    ]);

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role,
        createdAt: user.createdAt,
      },
      accessToken,
      refreshToken,
    });

    return attachAuthCookies(response, accessToken, refreshToken);
  } catch (error) {
    return handleApiError(error);
  }
}
