import type { NextApiRequest, NextApiResponse } from "next";
import { getExperience, saveExperience } from "@/src/lib/content";
import {
  getSessionTokenFromCookieHeader,
  verifySessionToken,
} from "@/src/lib/auth";
import { EXPERIENCE_PAGES, revalidatePages } from "@/src/lib/publicPages";
import { isValidJobs, normalizeJobs } from "@/src/lib/validation";
import { collectErrors, validateJob } from "@/src/lib/contentRules";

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
    const normalized = normalizeJobs(req.body);
    const fieldErrors = collectErrors(normalized, validateJob);
    if (fieldErrors.length > 0) {
      return res
        .status(400)
        .json({ error: "Some fields are invalid", fieldErrors });
    }
    try {
      await saveExperience(normalized);
    } catch (err) {
      console.error("Failed to save experience", err);
      return res.status(500).json({ error: "Failed to save" });
    }
    await revalidatePages(res, EXPERIENCE_PAGES);
    return res.status(200).json({ ok: true });
  }

  res.setHeader("Allow", "GET, PUT");
  return res.status(405).json({ error: "Method not allowed" });
}
