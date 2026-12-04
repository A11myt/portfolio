import { GithubProject, Job } from "@/src/types/Types";

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

function isBilingual(value: unknown): value is { de: string; en: string } {
  const v = value as { de?: unknown; en?: unknown } | null | undefined;
  return !!v && typeof v.de === "string" && typeof v.en === "string";
}

export function isValidJobs(value: unknown): value is Job[] {
  if (!Array.isArray(value)) return false;
  return value.every((item) => {
    const job = item as Partial<Job> | null;
    return (
      !!job &&
      typeof job.Company === "string" &&
      typeof job.Belonging === "string" &&
      isBilingual(job.Description) &&
      isStringArray(job.Stack) &&
      (job.EmployeeReferences === undefined ||
        typeof job.EmployeeReferences === "string")
    );
  });
}

export function isValidProjects(value: unknown): value is GithubProject[] {
  if (!Array.isArray(value)) return false;
  return value.every((item) => {
    const project = item as Partial<GithubProject> | null;
    return (
      !!project &&
      typeof project.Year === "string" &&
      typeof project.Name === "string" &&
      typeof project.MadeAt === "string" &&
      typeof project.Image === "string" &&
      isBilingual(project.Description) &&
      isStringArray(project.BuiltWith) &&
      typeof project.Link === "string" &&
      typeof project.frontPage === "boolean"
    );
  });
}

const trimList = (list: string[]) =>
  list.map((s) => s.trim()).filter((s) => s.length > 0);

/**
 * Trims single-line fields and tag lists before saving, so stray whitespace
 * from the admin form (e.g. `" Darknord"`) never reaches the public site.
 * Descriptions are left untouched on purpose.
 */
export function normalizeJobs(jobs: Job[]): Job[] {
  return jobs.map((job) => {
    const next: Job = {
      ...job,
      Company: job.Company.trim(),
      Belonging: job.Belonging.trim(),
      Stack: trimList(job.Stack),
    };
    if (job.EmployeeReferences !== undefined) {
      next.EmployeeReferences = job.EmployeeReferences.trim();
    }
    return next;
  });
}

export function normalizeProjects(projects: GithubProject[]): GithubProject[] {
  return projects.map((project) => ({
    ...project,
    Year: project.Year.trim(),
    Name: project.Name.trim(),
    MadeAt: project.MadeAt.trim(),
    Image: project.Image.trim(),
    Link: project.Link.trim(),
    BuiltWith: trimList(project.BuiltWith),
  }));
}
