import { createHmac, randomBytes, randomInt, timingSafeEqual } from "crypto";

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be configured with at least 32 characters in production.");
    }
    return "jostino-fallback-dev-secret-change-in-production-32chars";
  }
  return secret;
}

export function generateNumericOtp(digits = 6): string {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits;
  return String(randomInt(min, max));
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSecretToken(value: string): string {
  return createHmac("sha256", getAuthSecret()).update(value).digest("hex");
}

export function verifyHashedToken(rawValue: string, expectedHash: string): boolean {
  const computed = hashSecretToken(rawValue);
  const a = Buffer.from(computed, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}
