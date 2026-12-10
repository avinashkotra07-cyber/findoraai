import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { POST as logoutPost } from "@/app/api/v1/auth/logout/route";
import { GET as meGet } from "@/app/api/v1/auth/me/route";
import { POST as refreshPost } from "@/app/api/v1/auth/refresh/route";
import { POST as registerPost } from "@/app/api/v1/auth/register/route";
import { prisma } from "@/lib/db";

function makeRequest(
  url: string,
  method: string,
  body?: unknown,
  headers?: Record<string, string>
): NextRequest {
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    method,
    headers: {
      "content-type": "application/json",
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("Phase 1 API Integration: Health & Auth", () => {
  const testEmail = `phase1_test_${Date.now()}@campus.edu`;

  beforeAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: "phase1_test_" } },
    });
  });

  it("GET /api/v1/health returns ok and connected database", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("ok");
    expect(data.database).toBe("connected");
  });

  it("registers, prevents duplicates, logs in, refreshes, fetches /me, and logs out", async () => {
    // 1. Register
    const regRes = await registerPost(
      makeRequest("/api/v1/auth/register", "POST", {
        email: testEmail,
        fullName: "Phase One Tester",
        password: "StrongPassword123!",
      })
    );
    expect(regRes.status).toBe(201);
    const regData = await regRes.json();
    expect(regData.user.email).toBe(testEmail);
    expect(regData.user.role).toBe("user");
    expect(regData.accessToken).toBeTruthy();

    // 2. Duplicate registration -> 409
    const dupRes = await registerPost(
      makeRequest("/api/v1/auth/register", "POST", {
        email: testEmail,
        fullName: "Duplicate User",
        password: "StrongPassword123!",
      })
    );
    expect(dupRes.status).toBe(409);

    // 3. Invalid login -> 401
    const badLoginRes = await loginPost(
      makeRequest("/api/v1/auth/login", "POST", {
        email: testEmail,
        password: "WrongPassword!",
      })
    );
    expect(badLoginRes.status).toBe(401);

    // 4. Valid login -> 200
    const loginRes = await loginPost(
      makeRequest("/api/v1/auth/login", "POST", {
        email: testEmail,
        password: "StrongPassword123!",
      })
    );
    expect(loginRes.status).toBe(200);
    const loginData = await loginRes.json();
    expect(loginData.accessToken).toBeTruthy();
    expect(loginData.refreshToken).toBeTruthy();

    // 5. Protected /me without token -> 401
    const unauthMeRes = await meGet(makeRequest("/api/v1/auth/me", "GET"));
    expect(unauthMeRes.status).toBe(401);

    // 6. Protected /me with Bearer token -> 200
    const meRes = await meGet(
      makeRequest("/api/v1/auth/me", "GET", undefined, {
        authorization: `Bearer ${loginData.accessToken}`,
      })
    );
    expect(meRes.status).toBe(200);
    const meData = await meRes.json();
    expect(meData.user.email).toBe(testEmail);

    // 7. Refresh token -> 200
    const refreshRes = await refreshPost(
      makeRequest("/api/v1/auth/refresh", "POST", {
        refreshToken: loginData.refreshToken,
      })
    );
    expect(refreshRes.status).toBe(200);
    const refreshData = await refreshRes.json();
    expect(refreshData.accessToken).toBeTruthy();

    // 8. Logout -> 200
    const logoutRes = await logoutPost();
    expect(logoutRes.status).toBe(200);
  });
});
