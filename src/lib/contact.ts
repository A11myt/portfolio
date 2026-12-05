import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";

export const CONTACT_LIMITS = {
  name: 100,
  email: 200,
  message: 5000,
  minMessage: 10,
} as const;

/** Max. submissions per client within one window. */
export const RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_SECONDS = 60 * 60;

export type ContactMessage = { name: string; email: string; message: string };

export type ContactValidation =
  | { ok: true; value: ContactMessage }
  | { ok: false; error: string };

// Deliberately loose: real validation happens when Jason replies.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates and trims a contact form payload. Pure, so it's unit-tested and
 * shared by the API route.
 */
export function validateContactMessage(body: unknown): ContactValidation {
  const b = (body ?? {}) as Record<string, unknown>;
  if (
    typeof b.name !== "string" ||
    typeof b.email !== "string" ||
    typeof b.message !== "string"
  ) {
    return { ok: false, error: "missing_fields" };
  }
  const name = b.name.trim();
  const email = b.email.trim();
  const message = b.message.trim();

  if (!name || name.length > CONTACT_LIMITS.name) {
    return { ok: false, error: "invalid_name" };
  }
  // Header injection guard: name/email end up in mail headers.
  if (/[\r\n]/.test(name) || /[\r\n]/.test(email)) {
    return { ok: false, error: "invalid_name" };
  }
  if (email.length > CONTACT_LIMITS.email || !EMAIL_RE.test(email)) {
    return { ok: false, error: "invalid_email" };
  }
  if (
    message.length < CONTACT_LIMITS.minMessage ||
    message.length > CONTACT_LIMITS.message
  ) {
    return { ok: false, error: "invalid_message" };
  }
  return { ok: true, value: { name, email, message } };
}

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

export function memoryRateLimit(
  key: string,
  now: number = Date.now(),
  max: number = RATE_LIMIT_MAX,
  windowMs: number = RATE_LIMIT_WINDOW_SECONDS * 1000,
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

/** Returns true if the request is allowed. Fixed window per hashed IP. */
export async function checkRateLimit(ip: string): Promise<boolean> {
  const key = `ratelimit:contact:${hashIp(ip)}`;
  const redis = getRedis();
  if (redis) {
    try {
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, RATE_LIMIT_WINDOW_SECONDS);
      return count <= RATE_LIMIT_MAX;
    } catch {
      // Redis down: fall through to the in-memory limiter.
    }
  }
  return memoryRateLimit(key);
}

export function isMailConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY &&
      process.env.CONTACT_TO_EMAIL &&
      process.env.CONTACT_FROM_EMAIL,
  );
}

const RESEND_DEFAULT_URL = "https://api.resend.com";

/**
 * Base URL of the Resend API. `RESEND_API_URL` exists only so the Playwright
 * tests can point the server at `e2e/fake-resend.mjs`; leave it unset in
 * production.
 */
export function getResendApiUrl(): string {
  const url = process.env.RESEND_API_URL?.trim();
  return (url || RESEND_DEFAULT_URL).replace(/\/+$/, "");
}

/** Sends the message via Resend's REST API (no SDK dependency). */
export async function sendContactMail(msg: ContactMessage): Promise<void> {
  const res = await fetch(`${getResendApiUrl()}/emails`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM_EMAIL,
      to: [process.env.CONTACT_TO_EMAIL],
      reply_to: msg.email,
      subject: `Portfolio-Kontakt: ${msg.name}`,
      text: `Name: ${msg.name}\nE-Mail: ${msg.email}\n\n${msg.message}`,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend responded with ${res.status}`);
  }
}
