import { SignJWT, jwtVerify } from "jose";
import { stringifySetCookie, parseCookie } from "cookie";
import { getRedis } from "@/src/lib/redis";

export const SESSION_COOKIE_NAME = "admin_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is not configured.");
  }
  return new TextEncoder().encode(secret);
}

/**
 * Session revocation: every JWT carries the session version (`sv`) that was
 * current when it was issued. Logging out bumps the version in Redis, which
 * invalidates every session issued before — there is only one admin, so
 * "log out" means "log out everywhere". Without Redis configured the version
 * is a constant 0 (local dev): sessions then can't be revoked and simply
 * expire after 7 days.
 */
export const SESSION_VERSION_KEY = "auth:session-version";

/**
 * Current session version: 0 without Redis (or before the first logout),
 * null if Redis is configured but unreachable — callers fail closed then.
 */
export async function getSessionVersion(): Promise<number | null> {
  const redis = getRedis();
  if (!redis) return 0;
  try {
    const stored = await redis.get<number | string>(SESSION_VERSION_KEY);
    const version = Number(stored ?? 0);
    return Number.isSafeInteger(version) ? version : null;
  } catch {
    return null;
  }
}

/**
 * Invalidates all sessions issued so far. Returns false if that wasn't
 * possible (no Redis, or Redis errored) — the cookie is cleared anyway.
 */
export async function revokeAllSessions(): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return false;
  try {
    await redis.incr(SESSION_VERSION_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Set-Cookie header for a new session bound to the given session version. */
export async function createSessionCookie(
  sessionVersion: number = 0,
): Promise<string> {
  const token = await new SignJWT({ role: "admin", sv: sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());

  return stringifySetCookie({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(): string {
  return stringifySetCookie({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function verifySessionToken(
  token: string | undefined | null,
): Promise<boolean> {
  if (!token) return false;
  let issuedVersion: unknown;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    // Tokens from before revocation existed have no `sv` and count as 0.
    issuedVersion = payload.sv ?? 0;
  } catch {
    return false;
  }
  const current = await getSessionVersion();
  return current !== null && issuedVersion === current;
}

export function getSessionTokenFromCookieHeader(
  cookieHeader: string | null | undefined,
): string | undefined {
  if (!cookieHeader) return undefined;
  return parseCookie(cookieHeader)[SESSION_COOKIE_NAME];
}
