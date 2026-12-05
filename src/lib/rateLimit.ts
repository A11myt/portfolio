import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";

/**
 * Fixed-window rate limiting per client IP, shared by the contact form and
 * the admin login. Counts live in Redis (`ratelimit:<name>:<hash>`) and fall
 * back to a per-instance in-memory map when Redis is unset or unreachable.
 */
export type RateLimitPolicy = {
  /** Key namespace, e.g. "contact" → `ratelimit:contact:<hash>`. */
  name: string;
  /** Max. hits per client within one window. */
  max: number;
  windowSeconds: number;
};

/** First hop of x-forwarded-for (set by Vercel), else the socket address. */
export function getClientIp(
  forwardedFor: string | string[] | undefined,
  remoteAddress: string | undefined,
): string {
  const header = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
  const first = header?.split(",")[0]?.trim();
  return first || remoteAddress || "unknown";
}

// Only a hash of the IP is used as rate-limit key, never the raw address.
function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

export function rateLimitKey(policy: RateLimitPolicy, ip: string): string {
  return `ratelimit:${policy.name}:${hashIp(ip)}`;
}

function getRedis(): Redis | null {
  const url = process.env.REDIS_REST_URL;
  const token = process.env.REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

// Per-instance fallback when Redis isn't configured. Serverless instances
// don't share it, so it's weaker than the Redis limiter, but still stops a
// single client hammering one warm instance.
const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

/** Counts one hit; returns true while the key is within `max` per window. */
export function memoryRateLimit(
  key: string,
  max: number,
  windowMs: number,
  now: number = Date.now(),
): boolean {
  const bucket = memoryBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= max;
}

export function resetMemoryRateLimit(): void {
  memoryBuckets.clear();
}

/** Counts one hit for this client. Returns true if the request is allowed. */
export async function hitRateLimit(
  policy: RateLimitPolicy,
  ip: string,
): Promise<boolean> {
  const key = rateLimitKey(policy, ip);
  const redis = getRedis();
  if (redis) {
    try {
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, policy.windowSeconds);
      return count <= policy.max;
    } catch {
      // Redis down: fall through to the in-memory limiter.
    }
  }
  return memoryRateLimit(key, policy.max, policy.windowSeconds * 1000);
}

/** Forgets this client's hits (e.g. after a successful login). */
export async function clearRateLimit(
  policy: RateLimitPolicy,
  ip: string,
): Promise<void> {
  const key = rateLimitKey(policy, ip);
  memoryBuckets.delete(key);
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.del(key);
  } catch {
    // Not critical: the window expires on its own.
  }
}
