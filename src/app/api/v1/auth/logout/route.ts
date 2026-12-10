import { NextResponse } from "next/server";
import { clearAuthCookies } from "@/lib/auth-cookies";

/**
 * POST /api/v1/auth/logout
 * Clears authentication cookies.
 */
export async function POST() {
  const response = NextResponse.json({ message: "Logged out successfully." });
  return clearAuthCookies(response);
}
