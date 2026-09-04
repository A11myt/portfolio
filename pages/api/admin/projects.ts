import type { NextApiRequest, NextApiResponse } from "next";
import { getProjects, saveProjects } from "@/src/lib/content";
import {
  getSessionTokenFromCookieHeader,
  verifySessionToken,
} from "@/src/lib/auth";
import { GithubProject } from "@/src/types/Types";

function isValidProjects(value: unknown): value is GithubProject[] {
  if (!Array.isArray(value)) return false;
  return value.every((item) => {
    const project = item as Partial<GithubProject> | null;
    return (
      !!project &&
      typeof project.Year === "string" &&
      typeof project.Name === "string" &&
      typeof project.MadeAt === "string" &&
      typeof project.Image === "string" &&
      !!project.Description &&
      typeof project.Description.de === "string" &&
      typeof project.Description.en === "string" &&
      Array.isArray(project.BuiltWith) &&
      typeof project.Link === "string" &&
      typeof project.frontPage === "boolean"
    );
  });
}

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
    try {
      await saveProjects(req.body);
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
