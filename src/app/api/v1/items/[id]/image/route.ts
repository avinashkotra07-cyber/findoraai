import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { readUploadedImage } from "@/lib/storage";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/items/[id]/image
 * Serves an item's uploaded image while enforcing found-item privacy controls.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;

    const item = await prisma.item.findUnique({
      where: { id },
      select: { id: true, type: true, reporterId: true, imagePath: true },
    });

    if (!item || !item.imagePath) {
      throw new ApiError(404, "IMAGE_NOT_FOUND", "Item image not found.");
    }

    const isOwnerOrAdmin =
      user.role === "admin" || item.reporterId === user.id;

    if (item.type === "found" && !isOwnerOrAdmin) {
      throw new ApiError(
        403,
        "IMAGE_MASKED",
        "Found-item images are hidden until ownership is verified."
      );
    }

    const { buffer, contentType } = await readUploadedImage(item.imagePath);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
