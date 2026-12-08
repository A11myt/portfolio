import { describe, expect, it } from "vitest";
import {
  isValidJobs,
  isValidProjects,
  normalizeJobs,
  normalizeProjects,
} from "@/src/lib/validation";
import jobs from "@/data/Experience.json";
import projects from "@/data/Projects.json";

describe("isValidJobs / isValidProjects", () => {
  it("accepts the bundled seed data", () => {
    expect(isValidJobs(jobs)).toBe(true);
    expect(isValidProjects(projects)).toBe(true);
  });

  it("rejects non-arrays and broken items", () => {
    expect(isValidJobs({})).toBe(false);
    expect(isValidJobs([null])).toBe(false);
    expect(isValidJobs([{ ...jobs[0], Stack: [1, 2] }])).toBe(false);
    expect(isValidJobs([{ ...jobs[0], Description: { de: "x" } }])).toBe(false);
    expect(isValidProjects([{ ...projects[0], frontPage: "yes" }])).toBe(false);
    expect(isValidProjects([{ ...projects[0], cv: "yes" }])).toBe(false);
    expect(isValidProjects([{ ...projects[0], cv: false }])).toBe(true);
    expect(isValidProjects([{ ...projects[0], BuiltWith: "React" }])).toBe(false);
  });
});

describe("normalize*", () => {
  it("trims names and tags, drops empty tags, keeps descriptions", () => {
    const [p] = normalizeProjects([
      {
        ...projects[0],
        Name: " Darknord ",
        BuiltWith: [" Lua", "", "  "],
        Description: { de: " x ", en: "y\n" },
      },
    ]);
    expect(p.Name).toBe("Darknord");
    expect(p.BuiltWith).toEqual(["Lua"]);
    expect(p.Description).toEqual({ de: " x ", en: "y\n" });

    const [j] = normalizeJobs([
      { ...jobs[0], Company: " ACME ", Stack: ["C# "] },
    ]);
    expect(j.Company).toBe("ACME");
    expect(j.Stack).toEqual(["C#"]);
  });
});
