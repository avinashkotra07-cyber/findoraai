import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * PATCH /api/v1/notifications/[id]/read
 * Marks a notification as read for its owner.
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;

    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, "NOTIFICATION_NOT_FOUND", "Notification not found.");
    }

    if (existing.userId !== user.id) {
      throw new ApiError(403, "FORBIDDEN", "Cannot modify another user's notification.");
    }

    const notification = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    return NextResponse.json({ notification });
  } catch (error) {
    return handleApiError(error);
  }
}
