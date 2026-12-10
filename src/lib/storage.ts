import { randomUUID } from "crypto";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import { ApiError } from "./errors";

const UPLOAD_ROOT = path.resolve(process.cwd(), "uploads");
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function resolveSafePath(relativePath: string): string {
  const safeName = path.basename(relativePath);
  const fullPath = path.resolve(UPLOAD_ROOT, safeName);
  if (!fullPath.startsWith(UPLOAD_ROOT + path.sep)) {
    throw new ApiError(400, "INVALID_PATH", "Invalid storage path.");
  }
  return fullPath;
}

/**
 * Validates and saves an uploaded image file to local storage.
 * Returns the relative filename stored in the database.
 */
export async function saveUploadedImage(file: File): Promise<string> {
  const ext = ALLOWED_MIME_TYPES[file.type];
  if (!ext) {
    throw new ApiError(
      400,
      "UNSUPPORTED_FILE_TYPE",
      "Only JPEG, PNG, and WebP images are allowed."
    );
  }

  if (file.size === 0) {
    throw new ApiError(400, "EMPTY_FILE", "Uploaded image file is empty.");
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new ApiError(
      400,
      "FILE_TOO_LARGE",
      "Image size must not exceed 5 MB."
    );
  }

  await mkdir(UPLOAD_ROOT, { recursive: true });
  const filename = `${randomUUID()}.${ext}`;
  const fullPath = resolveSafePath(filename);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(fullPath, buffer);

  return filename;
}

/**
 * Reads an image file from local storage along with its MIME content type.
 */
export async function readUploadedImage(
  imagePath: string
): Promise<{ buffer: Buffer; contentType: string }> {
  const fullPath = resolveSafePath(imagePath);
  const ext = path.extname(fullPath).toLowerCase();
  const contentType = EXT_TO_MIME[ext] ?? "application/octet-stream";

  try {
    const buffer = await readFile(fullPath);
    return { buffer, contentType };
  } catch {
    throw new ApiError(404, "IMAGE_NOT_FOUND", "Image file not found.");
  }
}

/**
 * Deletes an uploaded image file if it exists; ignores missing files.
 */
export async function deleteUploadedImage(imagePath: string): Promise<void> {
  try {
    const fullPath = resolveSafePath(imagePath);
    await unlink(fullPath);
  } catch {
    // Ignore missing file on cleanup
  }
}
