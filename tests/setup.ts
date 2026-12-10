import { beforeEach } from "vitest";
import { resetRateLimitStore } from "@/lib/rate-limit";

beforeEach(() => {
  resetRateLimitStore();
});
