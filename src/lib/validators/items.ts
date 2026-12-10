import { z } from "zod";

export const ITEM_TYPES = ["lost", "found"] as const;
export const ITEM_STATUSES = [
  "open",
  "matched",
  "pending_pickup",
  "recovered",
  "archived",
] as const;

export const createItemSchema = z.object({
  type: z.enum(ITEM_TYPES),
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(120),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters.")
    .max(2000),
  category: z.string().trim().min(2).max(60).default("other"),
  color: z.string().trim().max(50).optional().nullable(),
  brand: z.string().trim().max(80).optional().nullable(),
  zoneId: z.string().uuid("Invalid campus zone ID."),
  occurredAt: z.coerce.date(),
});

export const updateItemSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().min(5).max(2000).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  color: z.string().trim().max(50).optional().nullable(),
  brand: z.string().trim().max(80).optional().nullable(),
  zoneId: z.string().uuid().optional(),
  occurredAt: z.coerce.date().optional(),
  status: z.enum(ITEM_STATUSES).optional(),
});
