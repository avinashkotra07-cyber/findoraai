import { NextRequest } from "next/server";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { verifyToken } from "./security";

export const ACCESS_COOKIE_NAME = "findora_access_token";
export const REFRESH_COOKIE_NAME = "findora_refresh_token";

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: "user" | "admin";
  isActive: boolean;
}

/**
 * Extracts a Bearer token from the Authorization header or falls back to the access cookie.
 */
export function extractAccessToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return request.cookies.get(ACCESS_COOKIE_NAME)?.value ?? null;
}

/**
 * Resolves the authenticated user from the request or throws 401/403 ApiError.
 */
export async function requireAuth(
  request: NextRequest
): Promise<AuthenticatedUser> {
  const token = extractAccessToken(request);
  if (!token) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
  }

  let payload;
  try {
    payload = await verifyToken(token, "access");
  } catch {
    throw new ApiError(401, "INVALID_TOKEN", "Invalid or expired access token.");
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    throw new ApiError(401, "USER_INACTIVE", "Account not found or inactive.");
  }

  return {
    ...user,
    role: user.role === "admin" ? "admin" : "user",
  };
}

/**
 * Ensures the authenticated user has the `admin` role.
 */
export async function requireAdmin(
  request: NextRequest
): Promise<AuthenticatedUser> {
  const user = await requireAuth(request);
  if (user.role !== "admin") {
    throw new ApiError(403, "FORBIDDEN", "Admin privileges required.");
  }
  return user;
}
