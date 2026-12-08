import { describe, expect, it } from "vitest";
import experienceSeed from "@/data/Experience.json";
import projectsSeed from "@/data/Projects.json";
import {
  collectErrors,
  validateJob,
  validateProject,
} from "@/src/lib/contentRules";
import { GithubProject, Job } from "@/src/types/Types";

const project = (patch: Partial<GithubProject> = {}): GithubProject => ({
  Year: "03-2026",
  Name: "Portfolio",
  MadeAt: "",
  Image: "",
  Description: { de: "Text", en: "Text" },
  BuiltWith: [],
  Link: "https://github.com/x/y",
  frontPage: true,
  ...patch,
});

const job = (patch: Partial<Job> = {}): Job => ({
  Company: "Acme",
  Belonging: "2023 - Present",
  Description: { de: "Text", en: "Text" },
  Stack: [],
  EmployeeReferences: "",
  ...patch,
});

describe("seed data", () => {
  it("passes all content rules (so existing content stays saveable)", () => {
    expect(collectErrors(projectsSeed as GithubProject[], validateProject)).toEqual([]);
    expect(collectErrors(experienceSeed as Job[], validateJob)).toEqual([]);
  });
});

describe("validateProject", () => {
  it("accepts a complete project", () => {
    expect(validateProject(project())).toEqual({});
  });

  it.each([
    ["", "Year is required."],
    ["2026", "Use the format MM-YYYY, e.g. 03-2026."],
    ["3-2026", "Use the format MM-YYYY, e.g. 03-2026."],
    ["13-2026", "Use the format MM-YYYY, e.g. 03-2026."],
    ["00-2026", "Use the format MM-YYYY, e.g. 03-2026."],
    ["2026-03", "Use the format MM-YYYY, e.g. 03-2026."],
  ])("rejects Year %j", (Year, message) => {
    expect(validateProject(project({ Year })).Year).toBe(message);
  });

  it("tolerates surrounding whitespace in Year (the API trims it)", () => {
    expect(validateProject(project({ Year: " 12-2024 " }))).toEqual({});
  });

  it("requires a name and an http(s) link", () => {
    const errors = validateProject(project({ Name: "  ", Link: "github.com/x" }));
    expect(Object.keys(errors).sort()).toEqual(["Link", "Name"]);
    expect(validateProject(project({ Link: "" })).Link).toBe("Link is required.");
  });

  it("accepts root-relative or http(s) images, rejects anything else", () => {
    expect(validateProject(project({ Image: "/images/a.png" }))).toEqual({});
    expect(validateProject(project({ Image: "https://cdn.x/a.png" }))).toEqual({});
    expect(validateProject(project({ Image: "images/a.png" })).Image).toBeDefined();
  });

  it("requires both descriptions only for homepage and CV projects", () => {
    const empty = { de: "", en: " " };
    expect(
      Object.keys(validateProject(project({ Description: empty }))).sort(),
    ).toEqual(["Description.de", "Description.en"]);
    expect(
      validateProject(project({ Description: empty, frontPage: false })),
    ).toEqual({});
    // ... and for projects listed on the CV.
    expect(
      Object.keys(validateProject(project({ Description: empty, frontPage: false, cv: true }))),
    ).toHaveLength(2);
  });
});

describe("validateJob", () => {
  it("accepts a complete job, with or without reference", () => {
    expect(validateJob(job())).toEqual({});
    expect(validateJob(job({ EmployeeReferences: undefined }))).toEqual({});
    expect(validateJob(job({ EmployeeReferences: "/documents/a.pdf" }))).toEqual({});
  });

  it("requires company, period and both descriptions", () => {
    const errors = validateJob(
      job({ Company: "", Belonging: " ", Description: { de: "", en: "" } }),
    );
    expect(Object.keys(errors).sort()).toEqual([
      "Belonging",
      "Company",
      "Description.de",
      "Description.en",
    ]);
  });

  it("rejects relative reference paths", () => {
    expect(
      validateJob(job({ EmployeeReferences: "documents/a.pdf" })).EmployeeReferences,
    ).toBeDefined();
  });
});

describe("collectErrors", () => {
  it("returns only failing entries, with their index", () => {
    const result = collectErrors(
      [project(), project({ Name: "" }), project()],
      validateProject,
    );
    expect(result).toEqual([{ index: 1, errors: { Name: "Name is required." } }]);
  });
});
