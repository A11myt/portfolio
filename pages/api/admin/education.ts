import type { NextApiRequest, NextApiResponse } from "next";
import { getEducation, saveEducation } from "@/src/lib/content";
import {
  getSessionTokenFromCookieHeader,
  verifySessionToken,
} from "@/src/lib/auth";
import { EDUCATION_PAGES, revalidatePages } from "@/src/lib/publicPages";
import { isValidEducation, normalizeEducation } from "@/src/lib/validation";
import { collectErrors, validateEducation } from "@/src/lib/contentRules";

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
    const education = await getEducation();
    return res.status(200).json(education);
  }

  if (req.method === "PUT") {
    if (!isValidEducation(req.body)) {
      return res.status(400).json({ error: "Invalid payload" });
    }
    const normalized = normalizeEducation(req.body);
    const fieldErrors = collectErrors(normalized, validateEducation);
    if (fieldErrors.length > 0) {
      return res
        .status(400)
        .json({ error: "Some fields are invalid", fieldErrors });
    }
    try {
      await saveEducation(normalized);
    } catch (err) {
      console.error("Failed to save education", err);
      return res.status(500).json({ error: "Failed to save" });
    }
    await revalidatePages(res, EDUCATION_PAGES);
    return res.status(200).json({ ok: true });
  }

  res.setHeader("Allow", "GET, PUT");
  return res.status(405).json({ error: "Method not allowed" });
}
