import { SignJWT, jwtVerify } from "jose";
import { stringifySetCookie, parseCookie } from "cookie";
import { getRedis } from "@/src/lib/redis";

export const SESSION_COOKIE_NAME = "admin_session";

/**
 * Session lifetime: a session ends after 24 h without any admin request
 * (idle timeout) and at the latest 7 days after the login (absolute limit).
 * The proxy renews the cookie on admin requests (see `renewedSessionCookie`),
 * so an active session slides forward until the absolute limit is reached.
 */
export const SESSION_IDLE_SECONDS = 60 * 60 * 24; // 24 h
export const SESSION_ABSOLUTE_SECONDS = 60 * 60 * 24 * 7; // 7 days
/** Renew at most this often, so not every request signs a new token. */
export const SESSION_RENEW_AFTER_SECONDS = 60 * 10;

/** Claims of a valid session, as seconds since the epoch. */
export interface SessionInfo {
  sessionVersion: number;
  loginAt: number;
  issuedAt: number;
  expiresAt: number;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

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
 * expire (24 h idle / 7 days absolute).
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

/**
 * Set-Cookie header for a session bound to the given session version.
 * `loginAt` (seconds) is kept across renewals; it defaults to now (= login).
 * The token expires after the idle timeout, but never later than
 * `loginAt + SESSION_ABSOLUTE_SECONDS`.
 */
export async function createSessionCookie(
  sessionVersion: number = 0,
  loginAt: number = nowSeconds(),
): Promise<string> {
  const now = nowSeconds();
  const expiresAt = Math.min(
    now + SESSION_IDLE_SECONDS,
    loginAt + SESSION_ABSOLUTE_SECONDS,
  );
  const token = await new SignJWT({ role: "admin", sv: sessionVersion, lat: loginAt })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(now)
    .setExpirationTime(expiresAt)
    .sign(getSecretKey());

  return stringifySetCookie({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(0, expiresAt - now),
  });
}

/**
 * Sliding expiry: a fresh Set-Cookie for a valid session that was issued more
 * than `SESSION_RENEW_AFTER_SECONDS` ago and hasn't reached its absolute
 * limit yet; null if nothing needs to change.
 */
export async function renewedSessionCookie(
  session: SessionInfo,
): Promise<string | null> {
  const now = nowSeconds();
  if (now - session.issuedAt < SESSION_RENEW_AFTER_SECONDS) return null;
  if (session.expiresAt >= session.loginAt + SESSION_ABSOLUTE_SECONDS) {
    return null; // already capped, renewing wouldn't extend it
  }
  return createSessionCookie(session.sessionVersion, session.loginAt);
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

/**
 * Decodes a session token; null if it is missing, forged, expired, revoked,
 * or Redis is configured but unreachable (fail closed).
 */
export async function readSession(
  token: string | undefined | null,
): Promise<SessionInfo | null> {
  if (!token) return null;
  let session: SessionInfo;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const issuedAt = typeof payload.iat === "number" ? payload.iat : 0;
    session = {
      // Tokens from before revocation existed have no `sv` and count as 0.
      sessionVersion: (payload.sv ?? 0) as number,
      // Tokens from before the idle timeout have no `lat`: login = issue time.
      loginAt: typeof payload.lat === "number" ? payload.lat : issuedAt,
      issuedAt,
      expiresAt: typeof payload.exp === "number" ? payload.exp : 0,
    };
  } catch {
    return null;
  }
  const current = await getSessionVersion();
  return current !== null && session.sessionVersion === current
    ? session
    : null;
}

export async function verifySessionToken(
  token: string | undefined | null,
): Promise<boolean> {
  return (await readSession(token)) !== null;
}

/**
 * Login/logout history for the dashboard: timestamps only (ISO strings),
 * no IPs or user agents. Best effort — never blocks a login or logout.
 */
export const LOGIN_HISTORY_KEY = "auth:logins";
export const LAST_LOGOUT_KEY = "auth:last-logout";
export const LOGIN_HISTORY_LENGTH = 5;

export interface AuthActivity {
  /** Most recent first. */
  logins: string[];
  lastLogout: string | null;
}

export async function getAuthActivity(): Promise<AuthActivity> {
  const redis = getRedis();
  if (!redis) return { logins: [], lastLogout: null };
  try {
    const [logins, lastLogout] = await Promise.all([
      redis.get<unknown>(LOGIN_HISTORY_KEY),
      redis.get<unknown>(LAST_LOGOUT_KEY),
    ]);
    return {
      logins: Array.isArray(logins)
        ? logins.filter((t): t is string => typeof t === "string")
        : [],
      lastLogout: typeof lastLogout === "string" ? lastLogout : null,
    };
  } catch {
    return { logins: [], lastLogout: null };
  }
}

export async function recordLogin(at: Date = new Date()): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    const { logins } = await getAuthActivity();
    await redis.set(
      LOGIN_HISTORY_KEY,
      [at.toISOString(), ...logins].slice(0, LOGIN_HISTORY_LENGTH),
    );
  } catch {
    // History is informational only.
  }
}

export async function recordLogout(at: Date = new Date()): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.set(LAST_LOGOUT_KEY, at.toISOString());
  } catch {
    // History is informational only.
  }
}

export function getSessionTokenFromCookieHeader(
  cookieHeader: string | null | undefined,
): string | undefined {
  if (!cookieHeader) return undefined;
  return parseCookie(cookieHeader)[SESSION_COOKIE_NAME];
}
