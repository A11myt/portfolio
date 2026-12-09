import { describe, expect, it } from "vitest";
import experienceSeed from "@/data/Experience.json";
import projectsSeed from "@/data/Projects.json";
import profileSeed from "@/data/Profile.json";
import {
  backupFileName,
  createBackup,
  parseBackup,
} from "@/src/lib/backup";
import { Education, GithubProject, Job, Profile } from "@/src/types/Types";

const jobs = experienceSeed as Job[];
const projects = projectsSeed as GithubProject[];
const profile = profileSeed as Profile;
const education: Education[] = [
  {
    Institution: "TH Example",
    Degree: { de: "B.Sc. Informatik", en: "B.Sc. Computer Science" },
    Period: "2018 - 2021",
    Location: "Cologne",
    Description: { de: "", en: "" },
    Link: "https://example.com",
    Certificate: "",
  },
];
const now = new Date("2026-12-04T10:00:00Z");

describe("backup", () => {
  it("round-trips the seed content", () => {
    const backup = createBackup(jobs, projects, profile, education, now);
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
    const base = createBackup(jobs, projects, profile, education, now);
    const v4 = parseBackup(JSON.stringify({ ...base, version: 4 }));
    expect(v4.ok).toBe(false);
    expect(!v4.ok && v4.error).toContain("Unsupported backup version (4)");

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
      JSON.stringify(createBackup(jobs, broken, profile, education, now)),
    );
    expect(result).toEqual({
      ok: false,
      error: "Projects, entry 2, Year: Use the format MM-YYYY, e.g. 03-2026.",
    });
  });

  it("still restores version 1 files, without touching the profile", () => {
    const v1 = { version: 1, exportedAt: "2026-12-01T00:00:00.000Z", experience: jobs, projects };
    expect(parseBackup(JSON.stringify(v1))).toEqual({
      ok: true,
      backup: { ...v1, profile: null, education: null },
    });
  });

  it("checks the profile of version 2 files", () => {
    const base = createBackup(jobs, projects, profile, education, now);
    const missing = parseBackup(JSON.stringify({ ...base, profile: undefined }));
    expect(!missing.ok && missing.error).toBe("The profile in this backup is malformed.");
    const broken = parseBackup(
      JSON.stringify({ ...base, profile: { ...profile, Title: { de: "", en: "Dev" } } }),
    );
    expect(!broken.ok && broken.error).toBe("Profile, Title.de: Title (DE) is required.");
  });

  it("restores version 2 files without touching the education list", () => {
    const { education: _omit, ...v2 } = {
      ...createBackup(jobs, projects, profile, education, now),
      version: 2,
    };
    void _omit;
    const parsed = parseBackup(JSON.stringify(v2));
    expect(parsed).toEqual({ ok: true, backup: { ...v2, education: null } });
  });

  it("checks the education list of version 3 files", () => {
    const base = createBackup(jobs, projects, profile, education, now);
    const missing = parseBackup(JSON.stringify({ ...base, education: undefined }));
    expect(!missing.ok && missing.error).toBe(
      "The education list in this backup is malformed.",
    );
    const broken = parseBackup(
      JSON.stringify({ ...base, education: [{ ...education[0], Period: "" }] }),
    );
    expect(!broken.ok && broken.error).toBe("Education, entry 1, Period: Period is required.");
  });
});
