import { describe, expect, it } from "vitest";
import experience from "@/data/Experience.json";
import { validateEducation, validateJob } from "@/src/lib/contentRules";
import {
  droppedFromEducation,
  droppedFromJob,
  educationToJob,
  getField,
  jobToEducation,
  setField,
} from "@/src/lib/transfer";
import type { Education, Job } from "@/src/types/Types";

const sgd = (experience as Job[]).find((job) => job.Company === "SGD")!;

const education: Education = {
  Institution: "HAW Hamburg",
  Degree: { de: "Informatik (ohne Abschluss)", en: "Computer Science (no degree)" },
  Period: "2018 - 2020",
  Location: "Hamburg",
  Description: { de: "", en: "" },
  Link: "https://www.haw-hamburg.de",
  Certificate: "",
};

describe("jobToEducation", () => {
  it("keeps company, period, description and reference; asks only for the degree", () => {
    const entry = jobToEducation(sgd);
    expect(entry.Institution).toBe("SGD");
    expect(entry.Period).toBe(sgd.Belonging);
    expect(entry.Description).toEqual(sgd.Description);
    expect(entry.Certificate).toBe(sgd.EmployeeReferences);
    expect(Object.keys(validateEducation(entry)).sort()).toEqual(["Degree.de", "Degree.en"]);
  });

  it("reports the stack as dropped", () => {
    expect(droppedFromJob(sgd)).toEqual(["Stack (C#)"]);
    expect(droppedFromJob({ ...sgd, Stack: [] })).toEqual([]);
  });

  it("does not share the description object with the source", () => {
    expect(jobToEducation(sgd).Description).not.toBe(sgd.Description);
  });
});

describe("educationToJob", () => {
  it("falls back to the degree when a description is empty, so the job is valid", () => {
    const job = educationToJob(education);
    expect(job).toEqual({
      Company: "HAW Hamburg",
      Belonging: "2018 - 2020",
      Description: education.Degree,
      Stack: [],
      EmployeeReferences: "",
    });
    expect(validateJob(job)).toEqual({});
    expect(droppedFromEducation(education)).toEqual([
      "Location (Hamburg)",
      "Website (https://www.haw-hamburg.de)",
    ]);
  });

  it("keeps the description and reports the degree as dropped when both texts exist", () => {
    const withText = { ...education, Location: "", Link: "", Description: { de: "Text", en: "Text" } };
    expect(educationToJob(withText).Description).toEqual({ de: "Text", en: "Text" });
    expect(droppedFromEducation(withText)).toEqual(["Degree (Computer Science (no degree))"]);
  });

  it("round-trips a job back to itself apart from the stack", () => {
    const back = educationToJob({ ...jobToEducation(sgd), Degree: { de: "FI", en: "IT" } });
    expect(back).toEqual({ ...sgd, Stack: [] });
  });
});

describe("getField / setField", () => {
  it("reads and writes nested content-rule keys without mutating", () => {
    const next = setField(education, "Degree.en", "B.Sc.");
    expect(getField(next, "Degree.en")).toBe("B.Sc.");
    expect(next.Degree.de).toBe(education.Degree.de);
    expect(education.Degree.en).toBe("Computer Science (no degree)");
    expect(getField(setField(education, "Period", "x"), "Period")).toBe("x");
    expect(getField(education, "Missing.key")).toBe("");
  });
});
