import { RateLimitError } from "@/lib/utils/errors";

interface BucketEntry {
  timestamps: number[];
}

const memoryBuckets = new Map<string, BucketEntry>();

export interface RateLimitConfig {
  key: string;
  limit: number;
  windowSeconds: number;
}

/**
 * Sliding-window in-memory rate limiter for fast request throttling.
 * Combined with DB-backed OTP cooldown & attempt limits for multi-instance safety.
 */
export function enforceRateLimit({
  key,
  limit,
  windowSeconds,
}: RateLimitConfig): void {
  const now = Date.now();
  const windowStart = now - windowSeconds * 1000;

  const entry = memoryBuckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowSeconds * 1000 - now) / 1000),
    );
    throw new RateLimitError(retryAfterSeconds);
  }

  entry.timestamps.push(now);
  memoryBuckets.set(key, entry);
}

export function clearRateLimitBuckets(): void {
  memoryBuckets.clear();
}
