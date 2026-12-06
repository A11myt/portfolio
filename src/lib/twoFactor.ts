import { getRedis } from "@/src/lib/redis";
import {
  generateBackupCodes,
  generateTotpSecret,
  hashBackupCode,
  isTotpFormat,
  otpauthUri,
  verifyTotp,
} from "@/src/lib/totp";

/**
 * Optional two-factor login (TOTP) for the admin. Everything lives in Redis:
 *
 * - `auth:totp` → `{ secret, enabledAt, backupCodes: sha256[], lastCounter }`
 *   while 2FA is on. Recovery if the phone and the backup codes are lost:
 *   delete this key in the Upstash console, then the password alone works.
 * - `auth:totp-pending` → `{ secret, createdAt }` during setup (10 min TTL),
 *   only moved to `auth:totp` once a code from the app was confirmed.
 *
 * Without Redis 2FA is simply unavailable (off). If Redis is configured but
 * unreachable, login fails closed (503) like the password check does.
 */
export const TOTP_KEY = "auth:totp";
export const TOTP_PENDING_KEY = "auth:totp-pending";
export const TOTP_PENDING_SECONDS = 10 * 60;
export const TOTP_ISSUER = "Portfolio Admin";
export const TOTP_ACCOUNT = "admin";

export interface TwoFactorRecord {
  secret: string;
  enabledAt: string;
  backupCodes: string[];
  /** Last accepted TOTP step; older or equal steps are refused (no replay). */
  lastCounter: number;
}

export type TwoFactorState =
  | { state: "off" }
  | { state: "on"; record: TwoFactorRecord }
  | { state: "unavailable" };

function isRecord(value: unknown): value is TwoFactorRecord {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.secret === "string" &&
    v.secret !== "" &&
    typeof v.enabledAt === "string" &&
    Array.isArray(v.backupCodes) &&
    v.backupCodes.every((c) => typeof c === "string") &&
    typeof v.lastCounter === "number"
  );
}

export async function getTwoFactorState(): Promise<TwoFactorState> {
  const redis = getRedis();
  if (!redis) return { state: "off" };
  try {
    const stored = await redis.get<unknown>(TOTP_KEY);
    return isRecord(stored) ? { state: "on", record: stored } : { state: "off" };
  } catch {
    return { state: "unavailable" };
  }
}

export type SecondFactorCheck =
  | { result: "ok"; usedBackupCode: boolean; backupCodesLeft: number }
  | { result: "invalid" }
  | { result: "unavailable" };

/**
 * Checks a TOTP code or a backup code against the stored record and
 * consumes it (TOTP step remembered, backup code removed).
 */
export async function verifySecondFactor(
  record: TwoFactorRecord,
  code: string,
  now: number = Date.now(),
): Promise<SecondFactorCheck> {
  const redis = getRedis();
  if (!redis) return { result: "unavailable" };

  let next: TwoFactorRecord;
  let usedBackupCode = false;
  if (isTotpFormat(code)) {
    const counter = verifyTotp(record.secret, code, now, record.lastCounter);
    if (counter === null) return { result: "invalid" };
    next = { ...record, lastCounter: counter };
  } else {
    const hash = hashBackupCode(code);
    if (!record.backupCodes.includes(hash)) return { result: "invalid" };
    next = { ...record, backupCodes: record.backupCodes.filter((h) => h !== hash) };
    usedBackupCode = true;
  }
  try {
    await redis.set(TOTP_KEY, next);
  } catch {
    // Can't mark the code as used: refuse rather than allow a replay.
    return { result: "unavailable" };
  }
  return { result: "ok", usedBackupCode, backupCodesLeft: next.backupCodes.length };
}

export interface TwoFactorSetup {
  secret: string;
  uri: string;
}

/** Creates a pending secret; it only becomes active via `enableTwoFactor`. */
export async function startTwoFactorSetup(
  at: Date = new Date(),
): Promise<TwoFactorSetup | null> {
  const redis = getRedis();
  if (!redis) return null;
  const secret = generateTotpSecret();
  try {
    await redis.set(
      TOTP_PENDING_KEY,
      { secret, createdAt: at.toISOString() },
      { ex: TOTP_PENDING_SECONDS },
    );
  } catch {
    return null;
  }
  return { secret, uri: otpauthUri(secret, TOTP_ACCOUNT, TOTP_ISSUER) };
}

export type EnableResult =
  | { result: "ok"; backupCodes: string[] }
  | { result: "no-setup" }
  | { result: "invalid" }
  | { result: "unavailable" };

/**
 * Activates the pending secret once the app shows a matching code. Returns
 * the backup codes in plain text -- the only time they are ever visible.
 */
export async function enableTwoFactor(
  code: string,
  now: number = Date.now(),
): Promise<EnableResult> {
  const redis = getRedis();
  if (!redis) return { result: "unavailable" };
  let pending: unknown;
  try {
    pending = await redis.get<unknown>(TOTP_PENDING_KEY);
  } catch {
    return { result: "unavailable" };
  }
  const secret =
    pending && typeof pending === "object"
      ? (pending as Record<string, unknown>).secret
      : undefined;
  if (typeof secret !== "string" || !secret) return { result: "no-setup" };

  const counter = isTotpFormat(code) ? verifyTotp(secret, code, now) : null;
  if (counter === null) return { result: "invalid" };

  const backupCodes = generateBackupCodes();
  const record: TwoFactorRecord = {
    secret,
    enabledAt: new Date(now).toISOString(),
    backupCodes: backupCodes.map(hashBackupCode),
    lastCounter: counter,
  };
  try {
    await redis.set(TOTP_KEY, record);
    await redis.del(TOTP_PENDING_KEY);
  } catch {
    return { result: "unavailable" };
  }
  return { result: "ok", backupCodes };
}

/** Replaces all backup codes (after a fresh second-factor check). */
export async function regenerateBackupCodes(
  record: TwoFactorRecord,
): Promise<string[] | null> {
  const redis = getRedis();
  if (!redis) return null;
  const backupCodes = generateBackupCodes();
  try {
    await redis.set(TOTP_KEY, { ...record, backupCodes: backupCodes.map(hashBackupCode) });
  } catch {
    return null;
  }
  return backupCodes;
}

export async function disableTwoFactor(): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return false;
  try {
    await redis.del(TOTP_KEY, TOTP_PENDING_KEY);
    return true;
  } catch {
    return false;
  }
}

/** For the dashboard (never the secret or code hashes). */
export type TwoFactorStatus =
  | { state: "on"; enabledAt: string; backupCodesLeft: number }
  | { state: "off" }
  | { state: "unavailable" };

export function toTwoFactorStatus(state: TwoFactorState): TwoFactorStatus {
  return state.state === "on"
    ? {
        state: "on",
        enabledAt: state.record.enabledAt,
        backupCodesLeft: state.record.backupCodes.length,
      }
    : state;
}
