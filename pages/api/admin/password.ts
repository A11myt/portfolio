import type { NextApiRequest, NextApiResponse } from "next";
import {
  createSessionCookie,
  getSessionTokenFromCookieHeader,
  getSessionVersion,
  readSession,
  revokeAllSessions,
} from "@/src/lib/auth";
import { getRedis } from "@/src/lib/redis";
import { setAdminPassword, verifyAdminPassword } from "@/src/lib/password";
import { newPasswordError } from "@/src/lib/passwordRules";
import {
  clearRateLimit,
  getClientIp,
  hitRateLimit,
  type RateLimitPolicy,
} from "@/src/lib/rateLimit";

/**
 * A stolen session must not be able to brute-force the current password
 * through this route either.
 */
export const PASSWORD_CHANGE_RATE_LIMIT: RateLimitPolicy = {
  name: "password-change",
  max: 5,
  windowSeconds: 15 * 60,
};

export type PasswordChangeField = "currentPassword" | "newPassword";

export interface PasswordChangeError {
  error: string;
  field?: PasswordChangeField;
}

/**
 * Changes the admin password (stored in Redis, wins over
 * ADMIN_PASSWORD_HASH) and ends every other session: the session version is
 * bumped and this browser gets a fresh cookie for the new version.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  // Defense in depth -- the proxy already gates /api/admin/*.
  const session = await readSession(
    getSessionTokenFromCookieHeader(req.headers.cookie),
  );
  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!getRedis()) {
    return res.status(409).json({
      error:
        "Changing the password needs Redis (REDIS_REST_URL / REDIS_REST_TOKEN); without it, set ADMIN_PASSWORD_HASH and redeploy",
    } satisfies PasswordChangeError);
  }

  const ip = getClientIp(
    req.headers["x-forwarded-for"],
    req.socket.remoteAddress,
  );
  if (!(await hitRateLimit(PASSWORD_CHANGE_RATE_LIMIT, ip))) {
    res.setHeader("Retry-After", String(PASSWORD_CHANGE_RATE_LIMIT.windowSeconds));
    return res.status(429).json({ error: "Too many attempts, try again later" });
  }

  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    return res.status(400).json({ error: "Invalid payload" });
  }
  const ruleError = newPasswordError(newPassword);
  if (ruleError) {
    return res
      .status(400)
      .json({ error: ruleError, field: "newPassword" } satisfies PasswordChangeError);
  }

  const check = await verifyAdminPassword(currentPassword);
  if (check === "unavailable") {
    return res.status(503).json({ error: "Session store unavailable" });
  }
  if (check === "invalid") {
    // 403, not 401: the session is fine, only the password is wrong.
    return res.status(403).json({
      error: "The current password is wrong",
      field: "currentPassword",
    } satisfies PasswordChangeError);
  }
  if (newPassword === currentPassword) {
    return res.status(400).json({
      error: "The new password must differ from the current one",
      field: "newPassword",
    } satisfies PasswordChangeError);
  }

  if (!(await setAdminPassword(newPassword))) {
    return res.status(503).json({ error: "Could not store the new password" });
  }
  await clearRateLimit(PASSWORD_CHANGE_RATE_LIMIT, ip);

  // End every session, then keep this one going under the new version.
  const revoked = await revokeAllSessions();
  const version = await getSessionVersion();
  if (version !== null) {
    res.setHeader("Set-Cookie", await createSessionCookie(version));
  }
  return res.status(200).json({ ok: true, revoked });
}
