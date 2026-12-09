import { Education, GithubProject, Job, Profile } from "@/src/types/Types";
import {
  isValidEducation,
  isValidJobs,
  isValidProfile,
  isValidProjects,
} from "@/src/lib/validation";
import {
  collectErrors,
  validateEducation,
  validateJob,
  validateProfile,
  validateProject,
} from "@/src/lib/contentRules";

/**
 * JSON backup of the editable content (Profile, Experience, Projects,
 * Education),
 * downloaded from the admin dashboard and restored through the normal admin
 * PUT routes. Pure helpers here so the format is unit-tested independent of
 * the UI.
 *
 * Version history: 1 = experience + projects; 2 = adds `profile`;
 * 3 = adds `education`. Older files still restore (what they don't contain
 * stays as it is).
 */
export const BACKUP_VERSION = 3;

export type ContentBackup = {
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  experience: Job[];
  projects: GithubProject[];
  profile: Profile;
  education: Education[];
};

/**
 * A checked backup; `profile` is null for version 1 files, `education` for
 * versions 1 and 2.
 */
export type ParsedBackup = {
  version: 1 | 2 | 3;
  exportedAt: string;
  experience: Job[];
  projects: GithubProject[];
  profile: Profile | null;
  education: Education[] | null;
};

export function createBackup(
  experience: Job[],
  projects: GithubProject[],
  profile: Profile,
  education: Education[],
  now: Date = new Date(),
): ContentBackup {
  return {
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    experience,
    projects,
    profile,
    education,
  };
}

/** `portfolio-content-2026-12-04.json` */
export function backupFileName(now: Date = new Date()): string {
  return `portfolio-content-${now.toISOString().slice(0, 10)}.json`;
}

export type ParseResult =
  | { ok: true; backup: ParsedBackup }
  | { ok: false; error: string };

/**
 * Checks an uploaded backup file: JSON, known version, correct shape and the
 * same content rules the editors enforce, so a restore can't be half-applied
 * because the second PUT gets rejected.
 */
export function parseBackup(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  const candidate = data as
    | (Partial<Omit<ContentBackup, "version">> & { version?: unknown })
    | null;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    return { ok: false, error: "This is not a portfolio content backup." };
  }
  const version = candidate.version;
  if (version !== 1 && version !== 2 && version !== 3) {
    return {
      ok: false,
      error: `Unsupported backup version (${String(version)}), expected 1 to ${BACKUP_VERSION}.`,
    };
  }
  if (!isValidJobs(candidate.experience)) {
    return { ok: false, error: "The experience list in this backup is malformed." };
  }
  if (!isValidProjects(candidate.projects)) {
    return { ok: false, error: "The project list in this backup is malformed." };
  }
  if (version >= 2 && !isValidProfile(candidate.profile)) {
    return { ok: false, error: "The profile in this backup is malformed." };
  }
  if (version >= 3 && !isValidEducation(candidate.education)) {
    return { ok: false, error: "The education list in this backup is malformed." };
  }
  const profile = version >= 2 ? (candidate.profile as Profile) : null;
  const education = version >= 3 ? (candidate.education as Education[]) : null;
  const profileErrors = profile ? validateProfile(profile) : {};
  const ruleError =
    describeFirst("Experience", collectErrors(candidate.experience, validateJob)) ??
    describeFirst("Projects", collectErrors(candidate.projects, validateProject)) ??
    describeFirst("Education", collectErrors(education ?? [], validateEducation)) ??
    describeProfile(profileErrors);
  if (ruleError) return { ok: false, error: ruleError };

  return {
    ok: true,
    backup: {
      version,
      exportedAt: typeof candidate.exportedAt === "string" ? candidate.exportedAt : "",
      experience: candidate.experience,
      projects: candidate.projects,
      profile,
      education,
    },
  };
}

function describeFirst(
  section: string,
  entries: { index: number; errors: Record<string, string> }[],
): string | null {
  if (entries.length === 0) return null;
  const { index, errors } = entries[0];
  const [field, message] = Object.entries(errors)[0];
  return `${section}, entry ${index + 1}, ${field}: ${message}`;
}

function describeProfile(errors: Record<string, string>): string | null {
  const first = Object.entries(errors)[0];
  return first ? `Profile, ${first[0]}: ${first[1]}` : null;
}
