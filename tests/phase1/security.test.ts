import { describe, expect, it } from "vitest";
import {
  hashPassword,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyToken,
} from "@/lib/security";
import { registerSchema, loginSchema } from "@/lib/validators/auth";

describe("Security utilities", () => {
  it("hashes and verifies passwords with unique salts", () => {
    const plain = "SuperSecurePass123!";
    const hash1 = hashPassword(plain);
    const hash2 = hashPassword(plain);

    expect(hash1).not.toBe(hash2);
    expect(verifyPassword(plain, hash1)).toBe(true);
    expect(verifyPassword(plain, hash2)).toBe(true);
    expect(verifyPassword("WrongPassword", hash1)).toBe(false);
    expect(verifyPassword(plain, "malformed-hash")).toBe(false);
  });

  it("signs and verifies access and refresh tokens with strict type checks", async () => {
    const payload = {
      sub: "user-123",
      email: "test@campus.edu",
      role: "user" as const,
    };

    const access = await signAccessToken(payload);
    const refresh = await signRefreshToken(payload);

    const decodedAccess = await verifyToken(access, "access");
    expect(decodedAccess.sub).toBe("user-123");
    expect(decodedAccess.role).toBe("user");
    expect(decodedAccess.type).toBe("access");

    const decodedRefresh = await verifyToken(refresh, "refresh");
    expect(decodedRefresh.sub).toBe("user-123");
    expect(decodedRefresh.type).toBe("refresh");

    // Cross-type token use must fail
    await expect(verifyToken(access, "refresh")).rejects.toThrow();
    await expect(verifyToken(refresh, "access")).rejects.toThrow();
    await expect(verifyToken("invalid.jwt.token", "access")).rejects.toThrow();
  });
});

describe("Auth validators", () => {
  it("normalizes email and rejects weak passwords", () => {
    const valid = registerSchema.parse({
      email: "  Alex@Campus.EDU ",
      fullName: "Alex Rivera",
      password: "Password123!",
    });
    expect(valid.email).toBe("alex@campus.edu");

    expect(() =>
      registerSchema.parse({
        email: "not-an-email",
        fullName: "A",
        password: "short",
      })
    ).toThrow();

    expect(() =>
      loginSchema.parse({
        email: "alex@campus.edu",
        password: "",
      })
    ).toThrow();
  });
});
