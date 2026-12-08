import type { GithubProject, Job } from "@/src/types/Types";
import { sortProjectsByYear } from "@/src/utils/projectYear";

/**
 * Whether a project is listed on the CV. Projects saved before the `cv`
 * field existed follow their homepage setting.
 */
export function isOnCv(project: GithubProject): boolean {
  return project.cv ?? project.frontPage;
}

/** Projects shown on the CV (see `isOnCv`), newest first. */
export function cvProjects(projects: GithubProject[]): GithubProject[] {
  return sortProjectsByYear(
    projects.filter(isOnCv),
    "desc",
  );
}

/**
 * Technologies from all jobs and CV projects, most used first (ties keep the
 * order in which they first appear). Case-insensitive duplicates are merged,
 * keeping the first spelling.
 */
export function collectSkills(jobs: Job[], projects: GithubProject[]): string[] {
  const seen = new Map<string, { name: string; count: number; first: number }>();
  const all = [...jobs.flatMap((job) => job.Stack), ...projects.flatMap((p) => p.BuiltWith)];
  all.forEach((raw, index) => {
    const name = raw.trim();
    if (!name) return;
    const key = name.toLowerCase();
    const entry = seen.get(key);
    if (entry) entry.count += 1;
    else seen.set(key, { name, count: 1, first: index });
  });
  return [...seen.values()]
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .map((entry) => entry.name);
}

/** A link as printed on paper: no protocol, no "www.", no trailing slash. */
export function displayUrl(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");
}
