export type GithubProject = {
  Year: string;
  Name: string;
  MadeAt: string;
  Image: string;
  Description: { de: string; en: string };
  BuiltWith: string[];
  Link: string;
  frontPage: boolean;
  /** Listed on the printable CV (/cv). Unset: follows `frontPage`. */
  cv?: boolean;
};

export type Language = "de" | "en";

export type Theme = "light" | "dark";

export type Job = {
  Company: string;
  Belonging: string;
  Description: { de: string; en: string };
  Stack: string[];
  EmployeeReferences?: string;
};

/**
 * One entry of the education list (degree, apprenticeship, school, course),
 * shown on the homepage and the CV. `Period` is free text like
 * `Job.Belonging` ("2018 - 2021"). `Description` may be empty in both
 * languages; `Link`/`Certificate` are optional ("" = none).
 */
export type Education = {
  Institution: string;
  Degree: { de: string; en: string };
  Period: string;
  Location: string;
  Description: { de: string; en: string };
  /** Website of the institution / programme (http/https). */
  Link: string;
  /** Root-relative path to a certificate PDF, e.g. /documents/x.pdf. */
  Certificate: string;
};

/** Platforms the homepage has an icon for (see `SocialIcon`). */
export const SOCIAL_PLATFORMS = [
  "github",
  "linkedin",
  "instagram",
  "xing",
  "x",
  "mastodon",
  "website",
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export type SocialLink = { Platform: SocialPlatform; Url: string };

/**
 * The owner's profile shown in the homepage sidebar, the "About" section and
 * the structured data. `About` holds paragraphs separated by a blank line.
 */
export type Profile = {
  Name: string;
  Title: { de: string; en: string };
  Tagline: { de: string; en: string };
  About: { de: string; en: string };
  Socials: SocialLink[];
  /**
   * Spoken languages for the CV (e.g. "Englisch" / "fließend"). Optional so
   * profiles stored before this field existed stay valid; missing = none.
   */
  Languages?: LanguageSkill[];
  /** Show Education before Experience (homepage and CV). Missing = false. */
  EducationFirst?: boolean;
};

/** One spoken language with its level, both bilingual (level may be empty). */
export type LanguageSkill = {
  Name: { de: string; en: string };
  Level: { de: string; en: string };
};
