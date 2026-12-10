import { HandoverToken, ItemMatch, VerificationChallenge } from "@prisma/client";
import { AuthenticatedUser } from "../auth";
import { ItemWithZone, serializeItem } from "./item";

export type MatchWithDetails = ItemMatch & {
  lostItem: ItemWithZone;
  foundItem: ItemWithZone;
  verifications?: VerificationChallenge[];
  handoverToken?: HandoverToken | null;
};

/**
 * Serializes an ItemMatch with privacy masking on the found item until approved.
 */
export function serializeMatch(
  match: MatchWithDetails,
  viewer: AuthenticatedUser
) {
  const isApprovedOrAdmin =
    viewer.role === "admin" ||
    match.status === "approved" ||
    Boolean(match.handoverToken);

  const foundViewer: AuthenticatedUser = isApprovedOrAdmin
    ? { ...viewer, role: "admin" }
    : viewer;

  return {
    id: match.id,
    lostItemId: match.lostItemId,
    foundItemId: match.foundItemId,
    similarityScore: match.similarityScore,
    spatiotemporalScore: match.spatiotemporalScore,
    overallConfidence: match.overallConfidence,
    matchReasoning: match.matchReasoning,
    status: match.status,
    createdAt: match.createdAt.toISOString(),
    updatedAt: match.updatedAt.toISOString(),
    lostItem: serializeItem(match.lostItem, viewer),
    foundItem: serializeItem(match.foundItem, foundViewer),
    verifications: (match.verifications ?? []).map((v) => ({
      id: v.id,
      status: v.status,
      aiScore: v.aiScore,
      createdAt: v.createdAt.toISOString(),
    })),
    handoverToken: match.handoverToken
      ? {
          id: match.handoverToken.id,
          pinCode: match.handoverToken.pinCode,
          qrPayload: match.handoverToken.qrPayload,
          expiresAt: match.handoverToken.expiresAt.toISOString(),
          redeemedAt: match.handoverToken.redeemedAt?.toISOString() ?? null,
        }
      : null,
  };
}
