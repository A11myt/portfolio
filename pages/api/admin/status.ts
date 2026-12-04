import type { NextApiRequest, NextApiResponse } from "next";
import { getContentStatus } from "@/src/lib/content";
import {
  getSessionTokenFromCookieHeader,
  verifySessionToken,
} from "@/src/lib/auth";

/** Storage/content status for the admin dashboard. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  // Defense in depth -- the proxy already gates /api/admin/*.
  const token = getSessionTokenFromCookieHeader(req.headers.cookie);
  if (!(await verifySessionToken(token))) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json(await getContentStatus());
}
