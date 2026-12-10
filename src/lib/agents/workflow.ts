import { prisma } from "../db";
import { ApiError } from "../errors";
import { logger } from "../logger";
import { readUploadedImage } from "../storage";
import {
  ChallengeQuestion,
  extractItemAttributes,
  generateChallengeQuestions,
  generateEmbedding,
  gradeVerificationAnswers,
} from "./ai-provider";
import {
  computeOverallConfidence,
  computeSpatiotemporalScore,
  cosineSimilarity,
} from "./scoring";

const MATCH_THRESHOLD = 0.5;

function parseEmbedding(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

/**
 * Autonomous agentic pipeline:
 * 1. Extracts AI attributes & generates embedding for the newly reported item.
 * 2. Searches open opposite-type items (`lost` <-> `found`).
 * 3. Scores candidates using vector similarity + campus zone/time proximity.
 * 4. Creates ItemMatch records, Notifications, and AuditLogs for strong candidates.
 */
export async function analyzeAndMatchItem(itemId: string) {
  const item = await prisma.item.findUnique({
    where: { id: itemId },
    include: { zone: true },
  });

  if (!item) {
    throw new ApiError(404, "ITEM_NOT_FOUND", "Item not found.");
  }

  let imageBuffer: Buffer | undefined;
  let imageMimeType: string | undefined;
  if (item.imagePath) {
    try {
      const img = await readUploadedImage(item.imagePath);
      imageBuffer = img.buffer;
      imageMimeType = img.contentType;
    } catch {
      // Continue text-only analysis if image cannot be read
    }
  }

  const extracted = await extractItemAttributes({
    title: item.title,
    description: item.description,
    category: item.category,
    color: item.color,
    brand: item.brand,
    imageBuffer,
    imageMimeType,
  });

  const embeddingText = [
    item.title,
    item.description,
    extracted.category,
    extracted.color ?? "",
    extracted.brand ?? "",
    extracted.keywords.join(" "),
  ]
    .filter(Boolean)
    .join(" ");

  const embedding = await generateEmbedding(embeddingText);

  const updatedItem = await prisma.item.update({
    where: { id: item.id },
    data: {
      category: item.category === "other" ? extracted.category : item.category,
      color: item.color ?? extracted.color,
      brand: item.brand ?? extracted.brand,
      aiAttributes: JSON.stringify(extracted),
      embedding: JSON.stringify(embedding),
    },
    include: { zone: true },
  });

  const oppositeType = item.type === "lost" ? "found" : "lost";
  const candidates = await prisma.item.findMany({
    where: {
      type: oppositeType,
      status: { in: ["open", "matched"] },
      embedding: { not: null },
      reporterId: { not: item.reporterId },
    },
    include: { zone: true },
  });

  const createdMatches = [];

  for (const candidate of candidates) {
    const candidateVec = parseEmbedding(candidate.embedding);
    const similarityScore = cosineSimilarity(embedding, candidateVec);
    const spatiotemporalScore = computeSpatiotemporalScore({
      zoneA: updatedItem.zone,
      zoneB: candidate.zone,
      occurredAtA: updatedItem.occurredAt,
      occurredAtB: candidate.occurredAt,
    });
    const categoryMatch = updatedItem.category === candidate.category;
    const overallConfidence = computeOverallConfidence(
      similarityScore,
      spatiotemporalScore,
      categoryMatch
    );

    if (overallConfidence < MATCH_THRESHOLD) {
      continue;
    }

    const lostItem = updatedItem.type === "lost" ? updatedItem : candidate;
    const foundItem = updatedItem.type === "found" ? updatedItem : candidate;

    const reasoning = `Semantic similarity ${(similarityScore * 100).toFixed(0)}%, campus/time proximity ${(spatiotemporalScore * 100).toFixed(0)}% (${lostItem.zone.name} ↔ ${foundItem.zone.name}).`;

    const existing = await prisma.itemMatch.findUnique({
      where: {
        lostItemId_foundItemId: {
          lostItemId: lostItem.id,
          foundItemId: foundItem.id,
        },
      },
    });

    if (existing) {
      continue;
    }

    const match = await prisma.itemMatch.create({
      data: {
        lostItemId: lostItem.id,
        foundItemId: foundItem.id,
        similarityScore,
        spatiotemporalScore,
        overallConfidence,
        matchReasoning: reasoning,
        status: "suggested",
      },
    });

    await prisma.item.updateMany({
      where: { id: { in: [lostItem.id, foundItem.id] }, status: "open" },
      data: { status: "matched" },
    });

    await prisma.notification.create({
      data: {
        userId: lostItem.reporterId,
        title: "Potential Match Found!",
        message: `Findora AI found a ${(overallConfidence * 100).toFixed(0)}% confidence match for "${lostItem.title}". Complete ownership verification to claim it.`,
        type: "match_found",
        relatedMatchId: match.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorType: "ai_agent",
        action: "MATCH_DETECTED",
        entityType: "ItemMatch",
        entityId: match.id,
        metadata: JSON.stringify({
          overallConfidence,
          similarityScore,
          spatiotemporalScore,
        }),
      },
    });

    createdMatches.push(match);
  }

  logger.info("Agentic matching completed", {
    itemId: item.id,
    matchesCreated: createdMatches.length,
  });

  return { item: updatedItem, matches: createdMatches };
}

/**
 * Generates ownership verification challenge questions for a match.
 * Strips expected hints before returning questions to the client.
 */
export async function startVerificationChallenge(
  matchId: string,
  userId: string,
  userRole: "user" | "admin"
) {
  const match = await prisma.itemMatch.findUnique({
    where: { id: matchId },
    include: { lostItem: true, foundItem: true },
  });

  if (!match) {
    throw new ApiError(404, "MATCH_NOT_FOUND", "Match not found.");
  }

  if (match.lostItem.reporterId !== userId && userRole !== "admin") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Only the lost-item owner can verify ownership for this match."
    );
  }

  const existingPending = await prisma.verificationChallenge.findFirst({
    where: { matchId, status: "pending" },
    orderBy: { createdAt: "desc" },
  });

  if (existingPending) {
    const parsed = JSON.parse(existingPending.questions) as ChallengeQuestion[];
    return {
      challengeId: existingPending.id,
      questions: parsed.map(({ id, question }) => ({ id, question })),
    };
  }

  const questions = await generateChallengeQuestions({
    title: match.foundItem.title,
    description: match.foundItem.description,
    color: match.foundItem.color,
    brand: match.foundItem.brand,
    aiAttributes: match.foundItem.aiAttributes,
  });

  const challenge = await prisma.verificationChallenge.create({
    data: {
      matchId,
      questions: JSON.stringify(questions),
      status: "pending",
    },
  });

  await prisma.itemMatch.update({
    where: { id: matchId },
    data: { status: "verifying" },
  });

  return {
    challengeId: challenge.id,
    questions: questions.map(({ id, question }) => ({ id, question })),
  };
}

/**
 * Grades submitted verification answers and updates match & notification state.
 */
export async function submitVerificationAnswers(
  matchId: string,
  userId: string,
  userRole: "user" | "admin",
  answers: Record<string, string>
) {
  const match = await prisma.itemMatch.findUnique({
    where: { id: matchId },
    include: { lostItem: true, foundItem: true },
  });

  if (!match) {
    throw new ApiError(404, "MATCH_NOT_FOUND", "Match not found.");
  }

  if (match.lostItem.reporterId !== userId && userRole !== "admin") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Only the lost-item owner can submit verification answers."
    );
  }

  const challenge = await prisma.verificationChallenge.findFirst({
    where: { matchId, status: "pending" },
    orderBy: { createdAt: "desc" },
  });

  if (!challenge) {
    throw new ApiError(
      404,
      "CHALLENGE_NOT_FOUND",
      "No active verification challenge found for this match."
    );
  }

  const questions = JSON.parse(challenge.questions) as ChallengeQuestion[];
  const result = await gradeVerificationAnswers(
    {
      title: match.foundItem.title,
      description: match.foundItem.description,
      color: match.foundItem.color,
      brand: match.foundItem.brand,
    },
    questions,
    answers
  );

  const nextChallengeStatus = result.passed ? "passed" : "failed";
  const nextMatchStatus = result.passed ? "verified" : "rejected";

  const updatedChallenge = await prisma.verificationChallenge.update({
    where: { id: challenge.id },
    data: {
      answers: JSON.stringify(answers),
      aiEvaluation: JSON.stringify(result),
      aiScore: result.score,
      status: nextChallengeStatus,
    },
  });

  await prisma.itemMatch.update({
    where: { id: matchId },
    data: { status: nextMatchStatus },
  });

  if (result.passed) {
    const admins = await prisma.user.findMany({
      where: { role: "admin", isActive: true },
      select: { id: true },
    });
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          title: "Ownership Verified — Ready for Review",
          message: `Match for "${match.lostItem.title}" passed AI verification (${Math.round(result.score * 100)}%).`,
          type: "verification_required",
          relatedMatchId: matchId,
        })),
      });
    }
  }

  await prisma.auditLog.create({
    data: {
      actorId: userId,
      actorType: "ai_agent",
      action: result.passed ? "VERIFICATION_PASSED" : "VERIFICATION_FAILED",
      entityType: "ItemMatch",
      entityId: matchId,
      metadata: JSON.stringify({ aiScore: result.score }),
    },
  });

  return {
    challengeId: updatedChallenge.id,
    status: nextChallengeStatus,
    matchStatus: nextMatchStatus,
    result,
  };
}
