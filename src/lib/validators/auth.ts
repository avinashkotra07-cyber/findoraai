import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address.").toLowerCase(),
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name must be under 100 characters."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be under 128 characters."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});
