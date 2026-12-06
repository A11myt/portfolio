import type { NextApiRequest, NextApiResponse } from "next";
import { getContentStatus, type ContentStatus } from "@/src/lib/content";
import {
  getAuthActivity,
  getSessionTokenFromCookieHeader,
  readSession,
  SESSION_ABSOLUTE_SECONDS,
  type AuthActivity,
} from "@/src/lib/auth";
import { getPasswordStatus, type PasswordStatus } from "@/src/lib/password";

export interface AdminStatus extends ContentStatus {
  session: {
    /** ISO timestamps of the current session. */
    loginAt: string;
    /** Ends here unless there is admin activity before. */
    expiresAt: string;
    /** Hard limit, no matter how active. */
    maxUntil: string;
  } & AuthActivity;
  password: PasswordStatus;
}

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();

/** Storage/content status and session info for the admin dashboard. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  // Defense in depth -- the proxy already gates /api/admin/*.
  const token = getSessionTokenFromCookieHeader(req.headers.cookie);
  const session = await readSession(token);
  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  res.setHeader("Cache-Control", "no-store");
  const [content, activity, password] = await Promise.all([
    getContentStatus(),
    getAuthActivity(),
    getPasswordStatus(),
  ]);
  const body: AdminStatus = {
    ...content,
    session: {
      loginAt: iso(session.loginAt),
      expiresAt: iso(session.expiresAt),
      maxUntil: iso(session.loginAt + SESSION_ABSOLUTE_SECONDS),
      ...activity,
    },
    password,
  };
  return res.status(200).json(body);
}
