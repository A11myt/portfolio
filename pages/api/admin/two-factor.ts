import type { NextApiRequest, NextApiResponse } from "next";
import {
  createSessionCookie,
  getSessionTokenFromCookieHeader,
  getSessionVersion,
  readSession,
  revokeAllSessions,
} from "@/src/lib/auth";
import { verifyAdminPassword } from "@/src/lib/password";
import {
  clearRateLimit,
  getClientIp,
  hitRateLimit,
  type RateLimitPolicy,
} from "@/src/lib/rateLimit";
import { getRedis } from "@/src/lib/redis";
import {
  disableTwoFactor,
  enableTwoFactor,
  getTwoFactorState,
  regenerateBackupCodes,
  startTwoFactorSetup,
  toTwoFactorStatus,
  verifySecondFactor,
  type TwoFactorStatus,
} from "@/src/lib/twoFactor";

/** Code/password guesses through a stolen session stay expensive. */
export const TWO_FACTOR_RATE_LIMIT: RateLimitPolicy = {
  name: "two-factor",
  max: 10,
  windowSeconds: 15 * 60,
};

export type TwoFactorAction = "setup" | "enable" | "disable" | "regenerate";
export type TwoFactorField = "code" | "password";

export interface TwoFactorResponse {
  status?: TwoFactorStatus;
  /** `setup` only. */
  secret?: string;
  uri?: string;
  /** `enable`/`regenerate` only -- shown once, never stored in plain text. */
  backupCodes?: string[];
  /** `enable` only: whether the other sessions could be ended. */
  revoked?: boolean;
  error?: string;
  field?: TwoFactorField;
}

/**
 * GET: 2FA status. POST `{ action }`:
 * - `setup` → new pending secret + otpauth link
 * - `enable` `{ code }` → activates it, returns backup codes, ends other sessions
 * - `regenerate` `{ code }` → new backup codes
 * - `disable` `{ password, code }` → turns 2FA off
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<TwoFactorResponse>,
) {
  // Defense in depth -- the proxy already gates /api/admin/*.
  const session = await readSession(
    getSessionTokenFromCookieHeader(req.headers.cookie),
  );
  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    return res
      .status(200)
      .json({ status: toTwoFactorStatus(await getTwoFactorState()) });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!getRedis()) {
    return res.status(409).json({
      error: "Two-factor login needs Redis (REDIS_REST_URL / REDIS_REST_TOKEN)",
    });
  }

  const ip = getClientIp(
    req.headers["x-forwarded-for"],
    req.socket.remoteAddress,
  );
  if (!(await hitRateLimit(TWO_FACTOR_RATE_LIMIT, ip))) {
    res.setHeader("Retry-After", String(TWO_FACTOR_RATE_LIMIT.windowSeconds));
    return res.status(429).json({ error: "Too many attempts, try again later" });
  }

  const { action, code, password } = (req.body ?? {}) as Record<string, unknown>;
  const state = await getTwoFactorState();
  if (state.state === "unavailable") {
    return res.status(503).json({ error: "Session store unavailable" });
  }

  switch (action as TwoFactorAction) {
    case "setup": {
      if (state.state === "on") {
        return res.status(409).json({ error: "Two-factor login is already on" });
      }
      const setup = await startTwoFactorSetup();
      if (!setup) return res.status(503).json({ error: "Session store unavailable" });
      return res.status(200).json(setup);
    }

    case "enable": {
      if (state.state === "on") {
        return res.status(409).json({ error: "Two-factor login is already on" });
      }
      if (typeof code !== "string") {
        return res.status(400).json({ error: "Invalid payload" });
      }
      const result = await enableTwoFactor(code);
      if (result.result === "unavailable") {
        return res.status(503).json({ error: "Session store unavailable" });
      }
      if (result.result === "no-setup") {
        return res
          .status(409)
          .json({ error: "The setup expired, start again", field: "code" });
      }
      if (result.result === "invalid") {
        return res.status(403).json({
          error: "That code doesn't match - check the time on your phone",
          field: "code",
        });
      }
      await clearRateLimit(TWO_FACTOR_RATE_LIMIT, ip);
      // Anyone else still signed in got there without the second factor.
      const revoked = await revokeAllSessions();
      const version = await getSessionVersion();
      if (version !== null) {
        res.setHeader("Set-Cookie", await createSessionCookie(version));
      }
      return res.status(200).json({
        backupCodes: result.backupCodes,
        revoked,
        status: toTwoFactorStatus(await getTwoFactorState()),
      });
    }

    case "regenerate":
    case "disable": {
      if (state.state !== "on") {
        return res.status(409).json({ error: "Two-factor login is off" });
      }
      if (typeof code !== "string" || (action === "disable" && typeof password !== "string")) {
        return res.status(400).json({ error: "Invalid payload" });
      }
      if (action === "disable") {
        const check = await verifyAdminPassword(password as string);
        if (check === "unavailable") {
          return res.status(503).json({ error: "Session store unavailable" });
        }
        if (check === "invalid") {
          return res
            .status(403)
            .json({ error: "The password is wrong", field: "password" });
        }
      }
      const second = await verifySecondFactor(state.record, code);
      if (second.result === "unavailable") {
        return res.status(503).json({ error: "Session store unavailable" });
      }
      if (second.result === "invalid") {
        return res
          .status(403)
          .json({ error: "That code is not valid", field: "code" });
      }
      await clearRateLimit(TWO_FACTOR_RATE_LIMIT, ip);

      if (action === "disable") {
        if (!(await disableTwoFactor())) {
          return res.status(503).json({ error: "Session store unavailable" });
        }
        return res.status(200).json({ status: { state: "off" } });
      }
      // Re-read: verifying may just have used up a backup code.
      const current = await getTwoFactorState();
      const codes =
        current.state === "on" ? await regenerateBackupCodes(current.record) : null;
      if (!codes) return res.status(503).json({ error: "Session store unavailable" });
      return res.status(200).json({
        backupCodes: codes,
        status: toTwoFactorStatus(await getTwoFactorState()),
      });
    }

    default:
      return res.status(400).json({ error: "Unknown action" });
  }
}
