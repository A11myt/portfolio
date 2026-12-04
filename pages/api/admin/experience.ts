import type { NextApiRequest, NextApiResponse } from "next";
import { getExperience, saveExperience } from "@/src/lib/content";
import {
  getSessionTokenFromCookieHeader,
  verifySessionToken,
} from "@/src/lib/auth";
import { isValidJobs, normalizeJobs } from "@/src/lib/validation";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  // Defense in depth -- middleware already gates /api/admin/*, verify again here.
  const token = getSessionTokenFromCookieHeader(req.headers.cookie);
  if (!(await verifySessionToken(token))) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (req.method === "GET") {
    const jobs = await getExperience();
    return res.status(200).json(jobs);
  }

  if (req.method === "PUT") {
    if (!isValidJobs(req.body)) {
      return res.status(400).json({ error: "Invalid payload" });
    }
    try {
      await saveExperience(normalizeJobs(req.body));
    } catch (err) {
      console.error("Failed to save experience", err);
      return res.status(500).json({ error: "Failed to save" });
    }
    try {
      await res.revalidate("/");
    } catch (err) {
      console.error("Failed to revalidate /", err);
    }
    return res.status(200).json({ ok: true });
  }

  res.setHeader("Allow", "GET, PUT");
  return res.status(405).json({ error: "Method not allowed" });
}
