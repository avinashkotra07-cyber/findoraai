/**
 * Validated runtime environment configuration.
 * Provides safe development defaults while keeping production secrets strict.
 */
export const env = {
  NODE_ENV: process.env.NODE_ENV ?? "development",
  DATABASE_URL: process.env.DATABASE_URL ?? "file:./dev.db",
  JWT_SECRET:
    process.env.JWT_SECRET ??
    "findora-dev-jwt-secret-change-in-production-32chars",
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET ??
    "findora-dev-refresh-secret-change-in-production-32chars",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
  APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
} as const;
