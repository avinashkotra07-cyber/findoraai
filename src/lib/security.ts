import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { env } from "./env";

const SCRYPT_KEYLEN = 64;
const ACCESS_TOKEN_TTL = "30m";
const REFRESH_TOKEN_TTL = "7d";

export interface TokenPayload {
  sub: string;
  email: string;
  role: "user" | "admin";
  type: "access" | "refresh";
}

function getSecretKey(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

/**
 * Hashes a plaintext password using scrypt with a random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `${salt}:${derivedKey}`;
}

/**
 * Verifies a plaintext password against a stored `salt:hash` string in constant time.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;

  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const keyBuffer = Buffer.from(keyHex, "hex");
  const derivedBuffer = scryptSync(password, salt, SCRYPT_KEYLEN);

  if (keyBuffer.length !== derivedBuffer.length) return false;
  return timingSafeEqual(keyBuffer, derivedBuffer);
}

/**
 * Signs a short-lived JWT access token.
 */
export async function signAccessToken(payload: {
  sub: string;
  email: string;
  role: "user" | "admin";
}): Promise<string> {
  return new SignJWT({ ...payload, type: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_TTL)
    .sign(getSecretKey(env.JWT_SECRET));
}

/**
 * Signs a longer-lived JWT refresh token.
 */
export async function signRefreshToken(payload: {
  sub: string;
  email: string;
  role: "user" | "admin";
}): Promise<string> {
  return new SignJWT({ ...payload, type: "refresh" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(REFRESH_TOKEN_TTL)
    .sign(getSecretKey(env.JWT_REFRESH_SECRET));
}

/**
 * Verifies a JWT access or refresh token and validates its expected token type.
 */
export async function verifyToken(
  token: string,
  expectedType: "access" | "refresh"
): Promise<TokenPayload> {
  const secret =
    expectedType === "access" ? env.JWT_SECRET : env.JWT_REFRESH_SECRET;
  const { payload } = await jwtVerify(token, getSecretKey(secret));

  if (
    payload.type !== expectedType ||
    typeof payload.sub !== "string" ||
    typeof payload.email !== "string" ||
    (payload.role !== "user" && payload.role !== "admin")
  ) {
    throw new Error("Invalid token payload");
  }

  return {
    sub: payload.sub,
    email: payload.email,
    role: payload.role,
    type: expectedType,
  };
}
