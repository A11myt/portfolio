import bcrypt from "bcryptjs";
import { getRedis } from "@/src/lib/redis";

/**
 * Admin password storage. The password set in the dashboard lives in Redis
 * (`auth:password` → `{ hash, changedAt }`) and wins over the
 * `ADMIN_PASSWORD_HASH` env var, so it can be changed without a redeploy.
 * Recovery: delete that key in the Upstash console and the env var applies
 * again.
 */
export const PASSWORD_KEY = "auth:password";
export const PASSWORD_BCRYPT_COST = 12;

export type PasswordRecord =
  | { source: "redis"; hash: string; changedAt: string }
  | { source: "env"; hash: string | undefined };

function isStored(value: unknown): value is { hash: string; changedAt: string } {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.hash === "string" && v.hash !== "" && typeof v.changedAt === "string";
}

/**
 * The active password hash; null if Redis is configured but unreachable.
 * Fail closed then: falling back to the env var could re-enable an old,
 * replaced password.
 */
export async function getPasswordRecord(): Promise<PasswordRecord | null> {
  const env: PasswordRecord = {
    source: "env",
    hash: process.env.ADMIN_PASSWORD_HASH || undefined,
  };
  const redis = getRedis();
  if (!redis) return env;
  try {
    const stored = await redis.get<unknown>(PASSWORD_KEY);
    return isStored(stored) ? { source: "redis", ...stored } : env;
  } catch {
    return null;
  }
}

export type PasswordCheck = "ok" | "invalid" | "unavailable";

export async function verifyAdminPassword(password: string): Promise<PasswordCheck> {
  const record = await getPasswordRecord();
  if (!record) return "unavailable";
  if (!record.hash) return "invalid";
  return (await bcrypt.compare(password, record.hash)) ? "ok" : "invalid";
}

/** Stores a new password hash in Redis; false without Redis or on errors. */
export async function setAdminPassword(
  password: string,
  at: Date = new Date(),
): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return false;
  try {
    const hash = await bcrypt.hash(password, PASSWORD_BCRYPT_COST);
    await redis.set(PASSWORD_KEY, { hash, changedAt: at.toISOString() });
    return true;
  } catch {
    return false;
  }
}

/** For the dashboard: where the password comes from (no hash). */
export type PasswordStatus =
  | { source: "redis"; changedAt: string }
  | { source: "env" }
  | { source: "unknown" };

export async function getPasswordStatus(): Promise<PasswordStatus> {
  const record = await getPasswordRecord();
  if (!record) return { source: "unknown" };
  return record.source === "redis"
    ? { source: "redis", changedAt: record.changedAt }
    : { source: "env" };
}
