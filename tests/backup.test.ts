import { describe, expect, it } from "vitest";
import experienceSeed from "@/data/Experience.json";
import projectsSeed from "@/data/Projects.json";
import {
  backupFileName,
  createBackup,
  parseBackup,
} from "@/src/lib/backup";
import { GithubProject, Job } from "@/src/types/Types";

const jobs = experienceSeed as Job[];
const projects = projectsSeed as GithubProject[];
const now = new Date("2026-12-04T10:00:00Z");

describe("backup", () => {
  it("round-trips the seed content", () => {
    const backup = createBackup(jobs, projects, now);
    expect(backup.exportedAt).toBe("2026-12-04T10:00:00.000Z");
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual({ ok: true, backup });
  });

  it("names the file after the export date", () => {
    expect(backupFileName(now)).toBe("portfolio-content-2026-12-04.json");
  });

  it.each([
    ["not json", "{", "This file is not valid JSON."],
    ["an array", "[]", "This is not a portfolio content backup."],
    ["null", "null", "This is not a portfolio content backup."],
  ])("rejects %s", (_label, text, error) => {
    expect(parseBackup(text)).toEqual({ ok: false, error });
  });

  it("rejects unknown versions and malformed lists", () => {
    const base = createBackup(jobs, projects, now);
    const v2 = parseBackup(JSON.stringify({ ...base, version: 2 }));
    expect(v2.ok).toBe(false);
    expect(!v2.ok && v2.error).toContain("Unsupported backup version (2)");

    const badJobs = parseBackup(JSON.stringify({ ...base, experience: [{}] }));
    expect(!badJobs.ok && badJobs.error).toBe(
      "The experience list in this backup is malformed.",
    );
    const badProjects = parseBackup(JSON.stringify({ ...base, projects: "x" }));
    expect(!badProjects.ok && badProjects.error).toBe(
      "The project list in this backup is malformed.",
    );
  });

  it("applies the content rules, naming the first broken field", () => {
    const broken = projects.map((p, i) => (i === 1 ? { ...p, Year: "2024" } : p));
    const result = parseBackup(
      JSON.stringify(createBackup(jobs, broken, now)),
    );
    expect(result).toEqual({
      ok: false,
      error: "Projects, entry 2, Year: Use the format MM-YYYY, e.g. 03-2026.",
    });
  });
});
