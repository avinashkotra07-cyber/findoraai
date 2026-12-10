import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { GET as analyticsGet } from "@/app/api/v1/admin/analytics/route";
import { POST as redeemPost } from "@/app/api/v1/admin/handover/redeem/route";
import { POST as approvePost } from "@/app/api/v1/admin/matches/[id]/approve/route";
import { GET as queueGet } from "@/app/api/v1/admin/queue/route";
import { POST as itemsPost } from "@/app/api/v1/items/route";
import { GET as matchesGet } from "@/app/api/v1/matches/route";
import { PATCH as readNotifPatch } from "@/app/api/v1/notifications/[id]/read/route";
import { GET as notifsGet } from "@/app/api/v1/notifications/route";
import { POST as verifyStartPost } from "@/app/api/v1/verifications/matches/[id]/start/route";
import { POST as verifySubmitPost } from "@/app/api/v1/verifications/matches/[id]/submit/route";
import { prisma } from "@/lib/db";
import { signAccessToken } from "@/lib/security";

function makeJsonReq(
  url: string,
  method: string,
  body?: unknown,
  token?: string
): NextRequest {
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("Phase 4: Admin Desk, QR/PIN Handover, Notifications & Analytics", () => {
  let finderToken = "";
  let ownerToken = "";
  let adminToken = "";
  let zoneId = "";

  beforeAll(async () => {
    const finder = await prisma.user.upsert({
      where: { email: "phase4_finder@campus.edu" },
      update: {},
      create: {
        email: "phase4_finder@campus.edu",
        fullName: "Phase4 Finder",
        passwordHash: "unused",
        role: "user",
      },
    });
    const owner = await prisma.user.upsert({
      where: { email: "phase4_owner@campus.edu" },
      update: {},
      create: {
        email: "phase4_owner@campus.edu",
        fullName: "Phase4 Owner",
        passwordHash: "unused",
        role: "user",
      },
    });
    const admin = await prisma.user.upsert({
      where: { email: "phase4_admin@findora.ai" },
      update: {},
      create: {
        email: "phase4_admin@findora.ai",
        fullName: "Phase4 Admin",
        passwordHash: "unused",
        role: "admin",
      },
    });

    finderToken = await signAccessToken({
      sub: finder.id,
      email: finder.email,
      role: "user",
    });
    ownerToken = await signAccessToken({
      sub: owner.id,
      email: owner.email,
      role: "user",
    });
    adminToken = await signAccessToken({
      sub: admin.id,
      email: admin.email,
      role: "admin",
    });

    const zone = await prisma.zone.findFirst();
    if (!zone) throw new Error("Seeded zones missing");
    zoneId = zone.id;

    await prisma.item.deleteMany({
      where: { reporterId: { in: [finder.id, owner.id] } },
    });
  });

  it("blocks non-admin users from admin endpoints", async () => {
    const qRes = await queueGet(
      makeJsonReq("/api/v1/admin/queue", "GET", undefined, ownerToken)
    );
    expect(qRes.status).toBe(403);

    const aRes = await analyticsGet(
      makeJsonReq("/api/v1/admin/analytics", "GET", undefined, ownerToken)
    );
    expect(aRes.status).toBe(403);
  });

  it("completes full approval, PIN handover, duplicate prevention, notifications, and analytics", async () => {
    const now = new Date().toISOString();

    await itemsPost(
      makeJsonReq(
        "/api/v1/items",
        "POST",
        {
          type: "found",
          title: "Black HydroFlask Water Bottle",
          description: "Matte black with a mountain sticker near the cap",
          category: "accessories",
          color: "Black",
          brand: "HydroFlask",
          zoneId,
          occurredAt: now,
        },
        finderToken
      )
    );

    await itemsPost(
      makeJsonReq(
        "/api/v1/items",
        "POST",
        {
          type: "lost",
          title: "HydroFlask Black Bottle",
          description: "Lost matte black HydroFlask with mountain sticker",
          category: "accessories",
          color: "Black",
          brand: "HydroFlask",
          zoneId,
          occurredAt: now,
        },
        ownerToken
      )
    );

    const matchesRes = await matchesGet(
      makeJsonReq("/api/v1/matches", "GET", undefined, ownerToken)
    );
    const match = (await matchesRes.json()).matches[0];
    expect(match).toBeDefined();

    // Start & pass verification
    const startRes = await verifyStartPost(
      makeJsonReq(
        `/api/v1/verifications/matches/${match.id}/start`,
        "POST",
        undefined,
        ownerToken
      ),
      { params: Promise.resolve({ id: match.id }) }
    );
    const { questions } = await startRes.json();
    const answers: Record<string, string> = {};
    for (const q of questions) {
      if (q.id === "q1") answers[q.id] = "HydroFlask";
      else if (q.id === "q2") answers[q.id] = "Black";
      else answers[q.id] = "Mountain sticker near the cap";
    }

    const submitRes = await verifySubmitPost(
      makeJsonReq(
        `/api/v1/verifications/matches/${match.id}/submit`,
        "POST",
        { answers },
        ownerToken
      ),
      { params: Promise.resolve({ id: match.id }) }
    );
    expect((await submitRes.json()).matchStatus).toBe("verified");

    // Admin views queue
    const queueRes = await queueGet(
      makeJsonReq("/api/v1/admin/queue", "GET", undefined, adminToken)
    );
    expect(queueRes.status).toBe(200);
    const queueData = await queueRes.json();
    expect(
      queueData.queue.some((m: { id: string }) => m.id === match.id)
    ).toBe(true);

    // Admin approves -> issues 6-digit PIN & QR payload
    const approveRes = await approvePost(
      makeJsonReq(
        `/api/v1/admin/matches/${match.id}/approve`,
        "POST",
        undefined,
        adminToken
      ),
      { params: Promise.resolve({ id: match.id }) }
    );
    expect(approveRes.status).toBe(200);
    const approveData = await approveRes.json();
    expect(approveData.matchStatus).toBe("approved");
    expect(approveData.handoverToken.pinCode).toHaveLength(6);

    // Owner checks notifications & marks one read
    const notifRes = await notifsGet(
      makeJsonReq("/api/v1/notifications", "GET", undefined, ownerToken)
    );
    expect(notifRes.status).toBe(200);
    const notifData = await notifRes.json();
    expect(notifData.unreadCount).toBeGreaterThanOrEqual(1);

    const firstNotifId = notifData.notifications[0].id;
    const readRes = await readNotifPatch(
      makeJsonReq(
        `/api/v1/notifications/${firstNotifId}/read`,
        "PATCH",
        undefined,
        ownerToken
      ),
      { params: Promise.resolve({ id: firstNotifId }) }
    );
    expect(readRes.status).toBe(200);
    expect((await readRes.json()).notification.isRead).toBe(true);

    // Admin redeems PIN -> marks items recovered
    const redeemRes = await redeemPost(
      makeJsonReq(
        "/api/v1/admin/handover/redeem",
        "POST",
        { pinCode: approveData.handoverToken.pinCode },
        adminToken
      )
    );
    expect(redeemRes.status).toBe(200);

    // Duplicate redemption -> 409
    const dupRedeemRes = await redeemPost(
      makeJsonReq(
        "/api/v1/admin/handover/redeem",
        "POST",
        { pinCode: approveData.handoverToken.pinCode },
        adminToken
      )
    );
    expect(dupRedeemRes.status).toBe(409);

    // Admin analytics reflects recovered items
    const analyticsRes = await analyticsGet(
      makeJsonReq("/api/v1/admin/analytics", "GET", undefined, adminToken)
    );
    expect(analyticsRes.status).toBe(200);
    const analytics = await analyticsRes.json();
    expect(analytics.summary.recoveredItems).toBeGreaterThanOrEqual(2);
    expect(analytics.byCategory.length).toBeGreaterThanOrEqual(1);
    expect(analytics.byZone.length).toBeGreaterThanOrEqual(5);
  });
});
