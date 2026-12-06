import type { NextApiRequest, NextApiResponse } from "next";
import { getSessionTokenFromCookieHeader, readSession } from "@/src/lib/auth";
import { clearCspReports, getCspReports } from "@/src/lib/cspReport";

/** GET: collected CSP violations. DELETE: clear them (after a fix). */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  // Defense in depth -- the proxy already gates /api/admin/*.
  const token = getSessionTokenFromCookieHeader(req.headers.cookie);
  if (!(await readSession(token))) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    return res.status(200).json({ reports: await getCspReports() });
  }
  if (req.method === "DELETE") {
    if (!(await clearCspReports())) {
      return res.status(503).json({ error: "Redis unreachable" });
    }
    return res.status(200).json({ reports: [] });
  }
  res.setHeader("Allow", "GET, DELETE");
  return res.status(405).json({ error: "Method not allowed" });
}
