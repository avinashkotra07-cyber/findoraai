import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { analyzeAndMatchItem } from "@/lib/agents/workflow";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { serializeItem } from "@/lib/serializers/item";
import { saveUploadedImage } from "@/lib/storage";
import { createItemSchema } from "@/lib/validators/items";

const ZONE_SELECT = {
  id: true,
  name: true,
  buildingCode: true,
  deskLocation: true,
} as const;

async function parseCreateItemRequest(request: NextRequest): Promise<{
  payload: unknown;
  imageFile: File | null;
}> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const fileEntry = formData.get("image");
    const imageFile =
      fileEntry instanceof File && fileEntry.size > 0 ? fileEntry : null;

    return {
      payload: {
        type: formData.get("type"),
        title: formData.get("title"),
        description: formData.get("description"),
        category: formData.get("category") ?? "other",
        color: formData.get("color") || null,
        brand: formData.get("brand") || null,
        zoneId: formData.get("zoneId"),
        occurredAt: formData.get("occurredAt"),
      },
      imageFile,
    };
  }

  const jsonBody = await request.json().catch(() => null);
  if (!jsonBody) {
    throw new ApiError(400, "INVALID_BODY", "Invalid JSON or form payload.");
  }
  return { payload: jsonBody, imageFile: null };
}

/**
 * GET /api/v1/items
 * Lists lost/found items with optional filtering and privacy masking for found items.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);

    const type = searchParams.get("type");
    const status = searchParams.get("status");
    const zoneId = searchParams.get("zoneId");
    const category = searchParams.get("category");
    const mine = searchParams.get("mine") === "true";
    const query = searchParams.get("q")?.trim();

    const where: Prisma.ItemWhereInput = {
      ...(type === "lost" || type === "found" ? { type } : {}),
      ...(status ? { status } : {}),
      ...(zoneId ? { zoneId } : {}),
      ...(category ? { category } : {}),
      ...(mine ? { reporterId: user.id } : {}),
      ...(query
        ? {
            OR: [
              { title: { contains: query } },
              { category: { contains: query } },
            ],
          }
        : {}),
    };

    const items = await prisma.item.findMany({
      where,
      include: { zone: { select: ZONE_SELECT } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({
      items: items.map((item) => serializeItem(item, user)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * POST /api/v1/items
 * Creates a new lost or found item report, optionally storing an uploaded image.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const { payload, imageFile } = await parseCreateItemRequest(request);
    const parsed = createItemSchema.parse(payload);

    const zone = await prisma.zone.findUnique({
      where: { id: parsed.zoneId },
      select: ZONE_SELECT,
    });
    if (!zone) {
      throw new ApiError(404, "ZONE_NOT_FOUND", "Selected campus zone not found.");
    }

    const imagePath = imageFile ? await saveUploadedImage(imageFile) : null;

    const item = await prisma.item.create({
      data: {
        reporterId: user.id,
        type: parsed.type,
        title: parsed.title,
        description: parsed.description,
        category: parsed.category,
        color: parsed.color ?? null,
        brand: parsed.brand ?? null,
        imagePath,
        zoneId: parsed.zoneId,
        occurredAt: parsed.occurredAt,
      },
      include: { zone: { select: ZONE_SELECT } },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorType: user.role,
        action: "ITEM_CREATED",
        entityType: "Item",
        entityId: item.id,
        metadata: JSON.stringify({ type: item.type, zoneId: item.zoneId }),
      },
    });

    const agentResult = await analyzeAndMatchItem(item.id);

    return NextResponse.json(
      {
        item: serializeItem(agentResult.item, user),
        matchesDetected: agentResult.matches.length,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
