import type { NextApiRequest, NextApiResponse } from "next";
import { getProfile, PROFILE_PAGES, saveProfile } from "@/src/lib/content";
import {
  getSessionTokenFromCookieHeader,
  verifySessionToken,
} from "@/src/lib/auth";
import { isValidProfile, normalizeProfile } from "@/src/lib/validation";
import { validateProfile } from "@/src/lib/contentRules";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  // Defense in depth -- proxy.ts already gates /api/admin/*, verify again here.
  const token = getSessionTokenFromCookieHeader(req.headers.cookie);
  if (!(await verifySessionToken(token))) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (req.method === "GET") {
    return res.status(200).json(await getProfile());
  }

  if (req.method === "PUT") {
    if (!isValidProfile(req.body)) {
      return res.status(400).json({ error: "Invalid payload" });
    }
    const normalized = normalizeProfile(req.body);
    const errors = validateProfile(normalized);
    if (Object.keys(errors).length > 0) {
      // Same shape as the list editors, with the profile as entry 0.
      return res.status(400).json({
        error: "Some fields are invalid",
        fieldErrors: [{ index: 0, errors }],
      });
    }
    try {
      await saveProfile(normalized);
    } catch (err) {
      console.error("Failed to save profile", err);
      return res.status(500).json({ error: "Failed to save" });
    }
    // The name also appears in titles/footers of the other public pages.
    for (const path of PROFILE_PAGES) {
      try {
        await res.revalidate(path);
      } catch (err) {
        console.error(`Failed to revalidate ${path}`, err);
      }
    }
    return res.status(200).json({ ok: true });
  }

  res.setHeader("Allow", "GET, PUT");
  return res.status(405).json({ error: "Method not allowed" });
}
