import type { NextApiRequest, NextApiResponse } from "next";
import { getProjects, saveProjects } from "@/src/lib/content";
import {
  getSessionTokenFromCookieHeader,
  verifySessionToken,
} from "@/src/lib/auth";
import { isValidProjects, normalizeProjects } from "@/src/lib/validation";
import { collectErrors, validateProject } from "@/src/lib/contentRules";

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
    const projects = await getProjects();
    return res.status(200).json(projects);
  }

  if (req.method === "PUT") {
    if (!isValidProjects(req.body)) {
      return res.status(400).json({ error: "Invalid payload" });
    }
    const normalized = normalizeProjects(req.body);
    const fieldErrors = collectErrors(normalized, validateProject);
    if (fieldErrors.length > 0) {
      return res
        .status(400)
        .json({ error: "Some fields are invalid", fieldErrors });
    }
    try {
      await saveProjects(normalized);
    } catch (err) {
      console.error("Failed to save projects", err);
      return res.status(500).json({ error: "Failed to save" });
    }
    try {
      await res.revalidate("/");
      await res.revalidate("/projects");
    } catch (err) {
      console.error("Failed to revalidate", err);
    }
    return res.status(200).json({ ok: true });
  }

  res.setHeader("Allow", "GET, PUT");
  return res.status(405).json({ error: "Method not allowed" });
}
