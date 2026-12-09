import {
  Education,
  GithubProject,
  Job,
  Profile,
  SOCIAL_PLATFORMS,
  SocialPlatform,
} from "@/src/types/Types";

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
      typeof project.frontPage === "boolean" &&
      (project.cv === undefined || typeof project.cv === "boolean")
    );
  });
}

export function isValidEducation(value: unknown): value is Education[] {
  if (!Array.isArray(value)) return false;
  return value.every((item) => {
    const entry = item as Partial<Education> | null;
    return (
      !!entry &&
      typeof entry.Institution === "string" &&
      isBilingual(entry.Degree) &&
      typeof entry.Period === "string" &&
      typeof entry.Location === "string" &&
      isBilingual(entry.Description) &&
      typeof entry.Link === "string" &&
      typeof entry.Certificate === "string"
    );
  });
}

export function isValidProfile(value: unknown): value is Profile {
  const profile = value as Partial<Profile> | null;
  return (
    !!profile &&
    typeof profile === "object" &&
    !Array.isArray(profile) &&
    typeof profile.Name === "string" &&
    isBilingual(profile.Title) &&
    isBilingual(profile.Tagline) &&
    isBilingual(profile.About) &&
    Array.isArray(profile.Socials) &&
    profile.Socials.every((item) => {
      const link = item as { Platform?: unknown; Url?: unknown } | null;
      return (
        !!link &&
        SOCIAL_PLATFORMS.includes(link.Platform as SocialPlatform) &&
        typeof link.Url === "string"
      );
    }) &&
    (profile.Languages === undefined ||
      (Array.isArray(profile.Languages) &&
        profile.Languages.every(
          (item) => !!item && isBilingual(item.Name) && isBilingual(item.Level),
        ))) &&
    (profile.EducationFirst === undefined ||
      typeof profile.EducationFirst === "boolean")
  );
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

const trimBoth = (value: { de: string; en: string }) => ({
  de: value.de.trim(),
  en: value.en.trim(),
});

/**
 * Trims every field (descriptions only at the outer edges) and drops unknown
 * extra keys, so what is stored matches the `Education` type exactly.
 */
export function normalizeEducation(entries: Education[]): Education[] {
  return entries.map((entry) => ({
    Institution: entry.Institution.trim(),
    Degree: trimBoth(entry.Degree),
    Period: entry.Period.trim(),
    Location: entry.Location.trim(),
    Description: trimBoth(entry.Description),
    Link: entry.Link.trim(),
    Certificate: entry.Certificate.trim(),
  }));
}

/**
 * Trims the single-line fields and drops social links whose URL was left
 * empty. The About text keeps its inner line breaks (blank line = new
 * paragraph), only outer whitespace goes. Unknown extra keys are dropped.
 */
export function normalizeProfile(profile: Profile): Profile {
  return {
    Name: profile.Name.trim(),
    Title: trimBoth(profile.Title),
    Tagline: trimBoth(profile.Tagline),
    About: trimBoth(profile.About),
    Socials: profile.Socials.map((link) => ({
      Platform: link.Platform,
      Url: link.Url.trim(),
    })).filter((link) => link.Url !== ""),
    Languages: (profile.Languages ?? []).map((item) => ({
      Name: trimBoth(item.Name),
      Level: trimBoth(item.Level),
    })),
    EducationFirst: profile.EducationFirst === true,
  };
}
