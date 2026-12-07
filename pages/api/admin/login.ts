import type { NextApiRequest, NextApiResponse } from "next";
import {
  createSessionCookie,
  getSessionVersion,
  recordLogin,
} from "@/src/lib/auth";
import { verifyAdminPassword } from "@/src/lib/password";
import {
  clearRateLimit,
  getClientIp,
  hitRateLimit,
  type RateLimitPolicy,
} from "@/src/lib/rateLimit";
import { getTwoFactorState, verifySecondFactor } from "@/src/lib/twoFactor";

/**
 * Brute-force guard: every attempt counts, a successful login clears the
 * counter. With bcrypt's cost this caps guessing at a few dozen tries per
 * hour per IP.
 */
export const LOGIN_RATE_LIMIT: RateLimitPolicy = {
  name: "login",
  max: 10,
  windowSeconds: 15 * 60,
};

/**
 * 401 body when the password was right but 2FA is on: the client then asks
 * for the code and sends password + code again.
 */
export interface LoginError {
  error: string;
  twoFactor?: boolean;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const ip = getClientIp(
    req.headers["x-forwarded-for"],
    req.socket.remoteAddress,
  );
  if (!(await hitRateLimit(LOGIN_RATE_LIMIT, ip))) {
    res.setHeader("Retry-After", String(LOGIN_RATE_LIMIT.windowSeconds));
    return res.status(429).json({ error: "Too many attempts" });
  }

  const { password } = req.body ?? {};
  if (typeof password !== "string") {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  // The password set in the dashboard (Redis) wins over ADMIN_PASSWORD_HASH.
  const check = await verifyAdminPassword(password);
  if (check === "unavailable") {
    return res.status(503).json({ error: "Session store unavailable" });
  }
  if (check === "invalid") {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const twoFactor = await getTwoFactorState();
  if (twoFactor.state === "unavailable") {
    return res.status(503).json({ error: "Session store unavailable" });
  }
  let backupCodesLeft: number | undefined;
  if (twoFactor.state === "on") {
    const { code } = req.body ?? {};
    if (typeof code !== "string" || !code.trim()) {
      return res.status(401).json({
        error: "Two-factor code required",
        twoFactor: true,
      } satisfies LoginError);
    }
    const check = await verifySecondFactor(twoFactor.record, code);
    if (check.result === "unavailable") {
      return res.status(503).json({ error: "Session store unavailable" });
    }
    if (check.result === "invalid") {
      return res.status(401).json({
        error: "Invalid two-factor code",
        twoFactor: true,
      } satisfies LoginError);
    }
    if (check.usedBackupCode) backupCodesLeft = check.backupCodesLeft;
  }

  // Fail closed: a session can only be issued if it can later be revoked.
  const sessionVersion = await getSessionVersion();
  if (sessionVersion === null) {
    return res.status(503).json({ error: "Session store unavailable" });
  }

  await clearRateLimit(LOGIN_RATE_LIMIT, ip);
  await recordLogin();
  res.setHeader("Set-Cookie", await createSessionCookie(sessionVersion));
  return res.status(200).json({ ok: true, backupCodesLeft });
}
