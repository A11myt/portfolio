import { GithubProject, Job } from "@/src/types/Types";
import { isValidJobs, isValidProjects } from "@/src/lib/validation";
import {
  collectErrors,
  validateJob,
  validateProject,
} from "@/src/lib/contentRules";

/**
 * JSON backup of the editable content (Experience + Projects), downloaded
 * from the admin dashboard and restored through the normal admin PUT routes.
 * Pure helpers here so the format is unit-tested independent of the UI.
 */
export const BACKUP_VERSION = 1;

export type ContentBackup = {
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  experience: Job[];
  projects: GithubProject[];
};

export function createBackup(
  experience: Job[],
  projects: GithubProject[],
  now: Date = new Date(),
): ContentBackup {
  return {
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    experience,
    projects,
  };
}

/** `portfolio-content-2026-12-04.json` */
export function backupFileName(now: Date = new Date()): string {
  return `portfolio-content-${now.toISOString().slice(0, 10)}.json`;
}

export type ParseResult =
  | { ok: true; backup: ContentBackup }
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
  const candidate = data as Partial<ContentBackup> | null;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    return { ok: false, error: "This is not a portfolio content backup." };
  }
  if (candidate.version !== BACKUP_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup version (${String(candidate.version)}), expected ${BACKUP_VERSION}.`,
    };
  }
  if (!isValidJobs(candidate.experience)) {
    return { ok: false, error: "The experience list in this backup is malformed." };
  }
  if (!isValidProjects(candidate.projects)) {
    return { ok: false, error: "The project list in this backup is malformed." };
  }
  const ruleError =
    describeFirst("Experience", collectErrors(candidate.experience, validateJob)) ??
    describeFirst("Projects", collectErrors(candidate.projects, validateProject));
  if (ruleError) return { ok: false, error: ruleError };

  return {
    ok: true,
    backup: {
      version: BACKUP_VERSION,
      exportedAt: typeof candidate.exportedAt === "string" ? candidate.exportedAt : "",
      experience: candidate.experience,
      projects: candidate.projects,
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
