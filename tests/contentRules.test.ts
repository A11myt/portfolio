import { describe, expect, it } from "vitest";
import experienceSeed from "@/data/Experience.json";
import projectsSeed from "@/data/Projects.json";
import educationSeed from "@/data/Education.json";
import { isValidEducation, normalizeEducation } from "@/src/lib/validation";
import {
  collectErrors,
  validateEducation,
  validateJob,
  validateProject,
} from "@/src/lib/contentRules";
import { Education, GithubProject, Job } from "@/src/types/Types";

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

describe("validateEducation / normalizeEducation", () => {
  const entry = (patch: Partial<Education> = {}): Education => ({
    Institution: "TH Example",
    Degree: { de: "B.Sc. Informatik", en: "B.Sc. Computer Science" },
    Period: "2018 - 2021",
    Location: "",
    Description: { de: "", en: "" },
    Link: "",
    Certificate: "",
    ...patch,
  });

  it("accepts a minimal entry (description, link and certificate optional)", () => {
    expect(validateEducation(entry())).toEqual({});
    expect(isValidEducation(educationSeed)).toBe(true);
  });

  it("requires institution, both degree texts and the period", () => {
    expect(
      validateEducation(
        entry({ Institution: " ", Degree: { de: "", en: " " }, Period: "" }),
      ),
    ).toEqual({
      Institution: "Institution is required.",
      "Degree.de": "German degree / title is required.",
      "Degree.en": "English degree / title is required.",
      Period: "Period is required.",
    });
  });

  it("needs the other description language once one is filled", () => {
    expect(validateEducation(entry({ Description: { de: "Text", en: "" } }))).toEqual({
      "Description.en": "English description is required.",
    });
  });

  it("checks link and certificate format", () => {
    expect(
      validateEducation(entry({ Link: "example.com", Certificate: "docs/x.pdf" })),
    ).toEqual({
      Link: "Link must start with http:// or https://.",
      Certificate: "Path must start with /, e.g. /documents/x.pdf.",
    });
    expect(
      validateEducation(
        entry({ Link: "https://example.com", Certificate: "/documents/x.pdf" }),
      ),
    ).toEqual({});
  });

  it("rejects malformed shapes and trims + drops extra keys when normalizing", () => {
    expect(isValidEducation([{ ...entry(), Degree: "B.Sc." }])).toBe(false);
    expect(isValidEducation({})).toBe(false);
    const messy = { ...entry({ Institution: " TH ", Period: " 2018 " }), extra: 1 };
    expect(normalizeEducation([messy])).toEqual([
      entry({ Institution: "TH", Period: "2018" }),
    ]);
  });
});
