import { Item, Zone } from "@prisma/client";
import { AuthenticatedUser } from "../auth";

export type ItemWithZone = Item & {
  zone?: Pick<Zone, "id" | "name" | "buildingCode" | "deskLocation"> | null;
};

export interface SerializedItem {
  id: string;
  reporterId: string;
  type: string;
  title: string;
  description: string;
  category: string;
  color: string | null;
  brand: string | null;
  aiAttributes: Record<string, unknown> | null;
  hasImage: boolean;
  imageUrl: string | null;
  zoneId: string;
  zone: Pick<Zone, "id" | "name" | "buildingCode" | "deskLocation"> | null;
  occurredAt: string;
  status: string;
  isMasked: boolean;
  createdAt: string;
  updatedAt: string;
}

function parseAiAttributes(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Serializes an Item for API responses while enforcing found-item privacy masking.
 * Found items hide raw images and AI-extracted hidden attributes from non-owners/non-admins.
 */
export function serializeItem(
  item: ItemWithZone,
  viewer: AuthenticatedUser
): SerializedItem {
  const isOwnerOrAdmin =
    viewer.role === "admin" || item.reporterId === viewer.id;
  const shouldMask = item.type === "found" && !isOwnerOrAdmin;
  const hasImage = Boolean(item.imagePath);

  return {
    id: item.id,
    reporterId: item.reporterId,
    type: item.type,
    title: item.title,
    description: shouldMask
      ? "Details masked for ownership verification."
      : item.description,
    category: item.category,
    color: shouldMask ? null : item.color,
    brand: shouldMask ? null : item.brand,
    aiAttributes: shouldMask ? null : parseAiAttributes(item.aiAttributes),
    hasImage,
    imageUrl:
      hasImage && !shouldMask ? `/api/v1/items/${item.id}/image` : null,
    zoneId: item.zoneId,
    zone: item.zone ?? null,
    occurredAt: item.occurredAt.toISOString(),
    status: item.status,
    isMasked: shouldMask,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}
