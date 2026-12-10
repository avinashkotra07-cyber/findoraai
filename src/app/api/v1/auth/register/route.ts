import { NextRequest, NextResponse } from "next/server";
import { attachAuthCookies } from "@/lib/auth-cookies";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  hashPassword,
  signAccessToken,
  signRefreshToken,
} from "@/lib/security";
import { registerSchema } from "@/lib/validators/auth";

/**
 * POST /api/v1/auth/register
 * Creates a new standard user account and issues JWT tokens.
 */
export async function POST(request: NextRequest) {
  try {
    const clientIp = request.headers.get("x-forwarded-for") ?? "local";
    const rate = checkRateLimit(`register:${clientIp}`, 10, 60_000);
    if (!rate.allowed) {
      throw new ApiError(429, "RATE_LIMITED", "Too many registration attempts.");
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = registerSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });

    if (existing) {
      throw new ApiError(
        409,
        "EMAIL_EXISTS",
        "An account with this email already exists."
      );
    }

    const user = await prisma.user.create({
      data: {
        email: parsed.email,
        fullName: parsed.fullName,
        passwordHash: hashPassword(parsed.password),
        role: "user",
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        createdAt: true,
      },
    });

    const tokenPayload = {
      sub: user.id,
      email: user.email,
      role: "user" as const,
    };

    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(tokenPayload),
      signRefreshToken(tokenPayload),
    ]);

    const response = NextResponse.json(
      {
        user,
        accessToken,
        refreshToken,
      },
      { status: 201 }
    );

    return attachAuthCookies(response, accessToken, refreshToken);
  } catch (error) {
    return handleApiError(error);
  }
}
