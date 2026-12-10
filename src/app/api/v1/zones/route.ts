import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { createZoneSchema } from "@/lib/validators/zones";

/**
 * GET /api/v1/zones
 * Returns all campus zones ordered alphabetically.
 */
export async function GET() {
  try {
    const zones = await prisma.zone.findMany({
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ zones });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * POST /api/v1/zones
 * Admin-only endpoint to create a new campus zone.
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);

    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = createZoneSchema.parse(body);

    const existing = await prisma.zone.findUnique({
      where: { name: parsed.name },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(
        409,
        "ZONE_EXISTS",
        "A campus zone with this name already exists."
      );
    }

    const zone = await prisma.zone.create({ data: parsed });
    return NextResponse.json({ zone }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
