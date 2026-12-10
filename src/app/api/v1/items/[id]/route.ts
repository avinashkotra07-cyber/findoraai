import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { serializeItem } from "@/lib/serializers/item";
import { deleteUploadedImage } from "@/lib/storage";
import { updateItemSchema } from "@/lib/validators/items";

const ZONE_SELECT = {
  id: true,
  name: true,
  buildingCode: true,
  deskLocation: true,
} as const;

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/items/[id]
 * Retrieves a single item with privacy masking applied for found items.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;

    const item = await prisma.item.findUnique({
      where: { id },
      include: { zone: { select: ZONE_SELECT } },
    });

    if (!item) {
      throw new ApiError(404, "ITEM_NOT_FOUND", "Item not found.");
    }

    return NextResponse.json({ item: serializeItem(item, user) });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * PATCH /api/v1/items/[id]
 * Updates an item; restricted to the original reporter or an admin.
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;

    const existing = await prisma.item.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, "ITEM_NOT_FOUND", "Item not found.");
    }

    if (existing.reporterId !== user.id && user.role !== "admin") {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "You do not have permission to update this item."
      );
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = updateItemSchema.parse(body);

    if (parsed.zoneId) {
      const zone = await prisma.zone.findUnique({
        where: { id: parsed.zoneId },
        select: { id: true },
      });
      if (!zone) {
        throw new ApiError(404, "ZONE_NOT_FOUND", "Campus zone not found.");
      }
    }

    const updated = await prisma.item.update({
      where: { id },
      data: parsed,
      include: { zone: { select: ZONE_SELECT } },
    });

    return NextResponse.json({ item: serializeItem(updated, user) });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * DELETE /api/v1/items/[id]
 * Deletes an item and its stored image; restricted to reporter or admin.
 */
export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;

    const existing = await prisma.item.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, "ITEM_NOT_FOUND", "Item not found.");
    }

    if (existing.reporterId !== user.id && user.role !== "admin") {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "You do not have permission to delete this item."
      );
    }

    await prisma.item.delete({ where: { id } });

    if (existing.imagePath) {
      await deleteUploadedImage(existing.imagePath);
    }

    return NextResponse.json({ message: "Item deleted successfully." });
  } catch (error) {
    return handleApiError(error);
  }
}
