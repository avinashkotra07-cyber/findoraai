import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { POST as itemsPost } from "@/app/api/v1/items/route";
import { GET as matchesGet } from "@/app/api/v1/matches/route";
import { POST as verifyStartPost } from "@/app/api/v1/verifications/matches/[id]/start/route";
import { POST as verifySubmitPost } from "@/app/api/v1/verifications/matches/[id]/submit/route";
import {
  extractItemAttributes,
  generateChallengeQuestions,
  gradeVerificationAnswers,
} from "@/lib/agents/ai-provider";
import {
  computeOverallConfidence,
  computeSpatiotemporalScore,
  cosineSimilarity,
} from "@/lib/agents/scoring";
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

describe("Phase 3: AI Agentic Matching & Verification", () => {
  let finderToken = "";
  let ownerToken = "";
  let ownerId = "";
  let zoneId = "";

  beforeAll(async () => {
    const finder = await prisma.user.upsert({
      where: { email: "phase3_finder@campus.edu" },
      update: {},
      create: {
        email: "phase3_finder@campus.edu",
        fullName: "Phase3 Finder",
        passwordHash: "unused",
        role: "user",
      },
    });
    const owner = await prisma.user.upsert({
      where: { email: "phase3_owner@campus.edu" },
      update: {},
      create: {
        email: "phase3_owner@campus.edu",
        fullName: "Phase3 Owner",
        passwordHash: "unused",
        role: "user",
      },
    });
    ownerId = owner.id;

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

    const zone = await prisma.zone.findFirst();
    if (!zone) throw new Error("Seeded zones missing");
    zoneId = zone.id;

    // Clean up previous test runs
    await prisma.item.deleteMany({
      where: { reporterId: { in: [finder.id, owner.id] } },
    });
  });

  it("computes cosine similarity and spatiotemporal scores accurately", () => {
    expect(cosineSimilarity([1, 0, 0], [1, 0, 0])).toBe(1);
    expect(cosineSimilarity([1, 0, 0], [0, 1, 0])).toBe(0);

    const now = new Date();
    const samePlaceSameTime = computeSpatiotemporalScore({
      zoneA: { id: "z1", latitude: 37.42, longitude: -122.17 },
      zoneB: { id: "z1", latitude: 37.42, longitude: -122.17 },
      occurredAtA: now,
      occurredAtB: now,
    });
    expect(samePlaceSameTime).toBe(1);

    const farPlaceOldTime = computeSpatiotemporalScore({
      zoneA: { id: "z1", latitude: 37.42, longitude: -122.17 },
      zoneB: { id: "z2", latitude: 37.52, longitude: -122.27 },
      occurredAtA: now,
      occurredAtB: new Date(now.getTime() - 1000 * 60 * 60 * 240),
    });
    expect(farPlaceOldTime).toBeLessThan(0.2);

    expect(computeOverallConfidence(0.9, 0.9, true)).toBeGreaterThan(0.9);
  });

  it("extracts attributes and grades verification answers deterministically", async () => {
    const attrs = await extractItemAttributes({
      title: "Black Sony Headphones",
      description: "Over-ear headphones with a red sticker on the left earcup",
    });
    expect(attrs.category).toBe("electronics");
    expect(attrs.color).toBe("Black");
    expect(attrs.brand).toBe("Sony");

    const questions = await generateChallengeQuestions({
      title: "Black Sony Headphones",
      description: "Red sticker on left earcup",
      color: "Black",
      brand: "Sony",
      aiAttributes: JSON.stringify(attrs),
    });
    expect(questions.length).toBeGreaterThanOrEqual(2);

    const passGrade = await gradeVerificationAnswers(
      {
        title: "Black Sony Headphones",
        description: "Red sticker on left earcup",
        color: "Black",
        brand: "Sony",
      },
      questions,
      {
        q1: "Sony",
        q2: "Black",
        q3: "It has a red sticker on the earcup",
      }
    );
    expect(passGrade.passed).toBe(true);
    expect(passGrade.score).toBeGreaterThanOrEqual(0.6);

    const failGrade = await gradeVerificationAnswers(
      {
        title: "Black Sony Headphones",
        description: "Red sticker on left earcup",
        color: "Black",
        brand: "Sony",
      },
      questions,
      {
        q1: "Bose",
        q2: "White",
        q3: "No stickers at all",
      }
    );
    expect(failGrade.passed).toBe(false);
  });

  it("autonomously matches lost & found items, sends notification, and verifies ownership end-to-end", async () => {
    const now = new Date().toISOString();

    // 1. Finder submits a FOUND item
    const foundRes = await itemsPost(
      makeJsonReq(
        "/api/v1/items",
        "POST",
        {
          type: "found",
          title: "Silver Apple MacBook Pro 14",
          description: "Has a blue NASA rocket sticker on the lid",
          category: "electronics",
          color: "Silver",
          brand: "Apple",
          zoneId,
          occurredAt: now,
        },
        finderToken
      )
    );
    expect(foundRes.status).toBe(201);

    // 2. Owner reports a LOST item -> triggers autonomous AI matching
    const lostRes = await itemsPost(
      makeJsonReq(
        "/api/v1/items",
        "POST",
        {
          type: "lost",
          title: "Apple MacBook Pro 14 Silver",
          description: "Lost my silver MacBook Pro with a rocket sticker",
          category: "electronics",
          color: "Silver",
          brand: "Apple",
          zoneId,
          occurredAt: now,
        },
        ownerToken
      )
    );
    expect(lostRes.status).toBe(201);
    const lostData = await lostRes.json();
    expect(lostData.matchesDetected).toBeGreaterThanOrEqual(1);

    // 3. Owner fetches matches (found item remains masked!)
    const matchesRes = await matchesGet(
      makeJsonReq("/api/v1/matches", "GET", undefined, ownerToken)
    );
    expect(matchesRes.status).toBe(200);
    const matches = (await matchesRes.json()).matches;
    expect(matches.length).toBeGreaterThanOrEqual(1);
    const match = matches[0];
    expect(match.foundItem.isMasked).toBe(true);
    expect(match.overallConfidence).toBeGreaterThanOrEqual(0.5);

    // 4. Notification was created for owner
    const notif = await prisma.notification.findFirst({
      where: { userId: ownerId, relatedMatchId: match.id },
    });
    expect(notif).not.toBeNull();

    // 5. Owner starts verification challenge
    const startRes = await verifyStartPost(
      makeJsonReq(
        `/api/v1/verifications/matches/${match.id}/start`,
        "POST",
        undefined,
        ownerToken
      ),
      { params: Promise.resolve({ id: match.id }) }
    );
    expect(startRes.status).toBe(200);
    const startData = await startRes.json();
    expect(startData.questions.length).toBeGreaterThanOrEqual(2);
    // Ensure expectedHint is never leaked to client
    expect(startData.questions[0].expectedHint).toBeUndefined();

    // 6. Owner submits accurate answers -> AI passes & marks match "verified"
    const answers: Record<string, string> = {};
    for (const q of startData.questions) {
      if (q.id === "q1") answers[q.id] = "Apple";
      else if (q.id === "q2") answers[q.id] = "Silver";
      else answers[q.id] = "Blue NASA rocket sticker on the lid";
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
    expect(submitRes.status).toBe(200);
    const submitData = await submitRes.json();
    expect(submitData.status).toBe("passed");
    expect(submitData.matchStatus).toBe("verified");
  });
});
