import type { NextApiRequest, NextApiResponse } from "next";
import {
  clearSessionCookie,
  getSessionTokenFromCookieHeader,
  recordLogout,
  revokeAllSessions,
  verifySessionToken,
} from "@/src/lib/auth";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Only a valid session may revoke sessions — otherwise anyone could log
  // the admin out by hitting this (public) route.
  const token = getSessionTokenFromCookieHeader(req.headers.cookie);
  const valid = await verifySessionToken(token);
  const revoked = valid ? await revokeAllSessions() : false;
  if (valid) await recordLogout();

  res.setHeader("Set-Cookie", clearSessionCookie());
  return res.status(200).json({ ok: true, revoked });
}
