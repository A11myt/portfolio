import type { NextApiRequest, NextApiResponse } from "next";
import {
  getEducation,
  getExperience,
  getProfile,
  getProjects,
} from "@/src/lib/content";
import {
  getSessionTokenFromCookieHeader,
  verifySessionToken,
} from "@/src/lib/auth";
import { backupFileName, createBackup } from "@/src/lib/backup";

/**
 * Downloads the live content as one JSON file. Restoring goes through the
 * normal PUT routes (see pages/admin/index.tsx), so there is no write here.
 */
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
  const now = new Date();
  const [experience, projects, profile, education] = await Promise.all([
    getExperience(),
    getProjects(),
    getProfile(),
    getEducation(),
  ]);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${backupFileName(now)}"`,
  );
  return res.status(200).json(createBackup(experience, projects, profile, education, now));
}
