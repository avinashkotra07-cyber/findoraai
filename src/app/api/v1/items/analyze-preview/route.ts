import { NextRequest, NextResponse } from "next/server";
import { extractItemAttributes } from "@/lib/agents/ai-provider";
import { requireAuth } from "@/lib/auth";
import { ApiError, handleApiError } from "@/lib/errors";

/**
 * POST /api/v1/items/analyze-preview
 * Extracts suggested category, color, brand, and tags from an image/text before submission.
 */
export async function POST(request: NextRequest) {
  try {
    await requireAuth(request);

    const contentType = request.headers.get("content-type") ?? "";
    let title = "";
    let description = "";
    let imageBuffer: Buffer | undefined;
    let imageMimeType: string | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      title = String(formData.get("title") ?? "");
      description = String(formData.get("description") ?? "");
      const fileEntry = formData.get("image");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        imageBuffer = Buffer.from(await fileEntry.arrayBuffer());
        imageMimeType = fileEntry.type;
      }
    } else {
      const body = await request.json().catch(() => null);
      if (!body) {
        throw new ApiError(400, "INVALID_JSON", "Invalid JSON payload.");
      }
      title = String(body.title ?? "");
      description = String(body.description ?? "");
    }

    const attributes = await extractItemAttributes({
      title: title || "Uploaded Item",
      description: description || "Item photo uploaded for identification",
      imageBuffer,
      imageMimeType,
    });

    return NextResponse.json({ attributes });
  } catch (error) {
    return handleApiError(error);
  }
}
