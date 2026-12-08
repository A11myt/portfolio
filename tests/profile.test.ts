import { describe, expect, it } from "vitest";
import profileSeed from "@/data/Profile.json";
import { isValidProfile, normalizeProfile } from "@/src/lib/validation";
import { validateProfile } from "@/src/lib/contentRules";
import { aboutParagraphs } from "@/src/lib/profile";
import type { Profile } from "@/src/types/Types";

const seed = profileSeed as Profile;

describe("profile shape", () => {
  it("accepts the bundled seed", () => {
    expect(isValidProfile(seed)).toBe(true);
    expect(validateProfile(seed)).toEqual({});
  });

  it("rejects broken shapes and unknown platforms", () => {
    expect(isValidProfile(null)).toBe(false);
    expect(isValidProfile([])).toBe(false);
    expect(isValidProfile({ ...seed, Title: "x" })).toBe(false);
    expect(isValidProfile({ ...seed, Socials: {} })).toBe(false);
    expect(
      isValidProfile({ ...seed, Socials: [{ Platform: "myspace", Url: "https://x" }] }),
    ).toBe(false);
    expect(
      isValidProfile({ ...seed, Socials: [{ Platform: "github", Url: 3 }] }),
    ).toBe(false);
  });
});

describe("normalizeProfile", () => {
  it("trims fields, keeps About paragraphs and drops empty links and extra keys", () => {
    const result = normalizeProfile({
      ...seed,
      Name: "  Jason ",
      About: { de: "\n Absatz 1\n\nAbsatz 2  ", en: "One" },
      Socials: [
        { Platform: "github", Url: " https://github.com/x " },
        { Platform: "xing", Url: "  " },
      ],
      Extra: true,
    } as Profile);
    expect(result.Name).toBe("Jason");
    expect(result.About.de).toBe("Absatz 1\n\nAbsatz 2");
    expect(result.Socials).toEqual([
      { Platform: "github", Url: "https://github.com/x" },
    ]);
    expect(result).not.toHaveProperty("Extra");
  });
});

describe("validateProfile", () => {
  it("requires name, title and about in both languages", () => {
    const errors = validateProfile({
      ...seed,
      Name: " ",
      Title: { de: "", en: "Dev" },
      About: { de: "Text", en: "" },
      Tagline: { de: "", en: "" },
    });
    expect(Object.keys(errors).sort()).toEqual(["About.en", "Name", "Title.de"]);
  });

  it("checks social URLs and duplicate platforms", () => {
    const errors = validateProfile({
      ...seed,
      Socials: [
        { Platform: "github", Url: "github.com/x" },
        { Platform: "linkedin", Url: "https://linkedin.com/in/x" },
        { Platform: "linkedin", Url: "https://linkedin.com/in/y" },
        { Platform: "x", Url: "" },
      ],
    });
    expect(errors).toEqual({
      "Socials.0.Url": "URL must start with http:// or https://.",
      "Socials.2.Url": "This platform is already listed.",
      "Socials.3.Url": "URL is required (or remove the link).",
    });
  });
});

describe("aboutParagraphs", () => {
  it("splits on blank lines and joins single line breaks", () => {
    expect(aboutParagraphs("A\nline\n\n  \nB\r\n\r\nC")).toEqual(["A line", "B", "C"]);
    expect(aboutParagraphs("   ")).toEqual([]);
  });
});

describe("languages and section order", () => {
  const english = {
    Name: { de: " Englisch ", en: "English" },
    Level: { de: "fließend", en: "fluent " },
  };

  it("accepts profiles without the optional fields and rejects malformed ones", () => {
    expect(isValidProfile({ ...seed, Languages: [english], EducationFirst: true })).toBe(true);
    expect(isValidProfile({ ...seed, Languages: [{ Name: "English" }] })).toBe(false);
    expect(isValidProfile({ ...seed, Languages: {} })).toBe(false);
    expect(isValidProfile({ ...seed, EducationFirst: "yes" })).toBe(false);
  });

  it("normalizes missing fields to their defaults and trims languages", () => {
    const plain = normalizeProfile(seed);
    expect(plain.Languages).toEqual([]);
    expect(plain.EducationFirst).toBe(false);
    const result = normalizeProfile({ ...seed, Languages: [english], EducationFirst: true });
    expect(result.Languages).toEqual([
      { Name: { de: "Englisch", en: "English" }, Level: { de: "fließend", en: "fluent" } },
    ]);
    expect(result.EducationFirst).toBe(true);
  });

  it("requires the language name in both languages and the level in both or neither", () => {
    const errors = validateProfile({
      ...seed,
      Languages: [
        english,
        { Name: { de: "Deutsch", en: "" }, Level: { de: "", en: "native" } },
        { Name: { de: "Spanisch", en: "Spanish" }, Level: { de: "", en: "" } },
      ],
    });
    expect(Object.keys(errors).sort()).toEqual([
      "Languages.1.Level.de",
      "Languages.1.Name.en",
    ]);
  });
});
