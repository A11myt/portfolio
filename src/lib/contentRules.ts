import { isOnCv } from "@/src/lib/cv";
import { Education, GithubProject, Job, Profile } from "@/src/types/Types";

/**
 * Content rules shared by the admin forms (errors shown at the field) and the
 * admin API (400 on violation), so there is exactly one place to change what
 * counts as "valid content". `isValidJobs`/`isValidProjects` in
 * `validation.ts` only check the *shape*; these check the *values*.
 *
 * Field keys are the property names, descriptions use `Description.de` /
 * `Description.en`. Messages are English like the rest of the admin UI.
 */
export type FieldErrors = Record<string, string>;

export type EntryErrors = { index: number; errors: FieldErrors };

const YEAR_PATTERN = /^(0[1-9]|1[0-2])-\d{4}$/;
const HTTP_URL = /^https?:\/\/\S+$/i;

const isBlank = (value: string | undefined) => !value || value.trim() === "";

function checkDescription(
  errors: FieldErrors,
  description: { de: string; en: string },
) {
  if (isBlank(description.de)) errors["Description.de"] = "German description is required.";
  if (isBlank(description.en)) errors["Description.en"] = "English description is required.";
}

export function validateProject(project: GithubProject): FieldErrors {
  const errors: FieldErrors = {};
  if (isBlank(project.Name)) errors.Name = "Name is required.";

  const year = project.Year.trim();
  if (year === "") errors.Year = "Year is required.";
  else if (!YEAR_PATTERN.test(year))
    errors.Year = "Use the format MM-YYYY, e.g. 03-2026.";

  const link = project.Link.trim();
  if (link === "") errors.Link = "Link is required.";
  else if (!HTTP_URL.test(link))
    errors.Link = "Link must start with http:// or https://.";

  const image = project.Image.trim();
  if (image !== "" && !image.startsWith("/") && !HTTP_URL.test(image))
    errors.Image = "Image must be a path starting with / or an http(s) URL.";

  // Several older projects have no text yet; they may stay off the homepage
  // and the CV, but anything shown there needs both languages.
  if (project.frontPage || isOnCv(project)) checkDescription(errors, project.Description);
  return errors;
}

export function validateJob(job: Job): FieldErrors {
  const errors: FieldErrors = {};
  if (isBlank(job.Company)) errors.Company = "Company is required.";
  if (isBlank(job.Belonging)) errors.Belonging = "Period is required.";
  checkDescription(errors, job.Description);

  const reference = job.EmployeeReferences?.trim() ?? "";
  if (reference !== "" && !reference.startsWith("/"))
    errors.EmployeeReferences = "Path must start with /, e.g. /documents/x.pdf.";
  return errors;
}

/**
 * Education rules. Keys: `Institution`, `Degree.de`/`Degree.en`, `Period`,
 * `Description.de`/`Description.en`, `Link`, `Certificate`. The description
 * is optional, but once one language has text the other one is required too
 * (the site shows the entry in both languages).
 */
export function validateEducation(entry: Education): FieldErrors {
  const errors: FieldErrors = {};
  if (isBlank(entry.Institution)) errors.Institution = "Institution is required.";
  if (isBlank(entry.Degree.de)) errors["Degree.de"] = "German degree / title is required.";
  if (isBlank(entry.Degree.en)) errors["Degree.en"] = "English degree / title is required.";
  if (isBlank(entry.Period)) errors.Period = "Period is required.";
  if (!isBlank(entry.Description.de) || !isBlank(entry.Description.en))
    checkDescription(errors, entry.Description);

  const link = entry.Link.trim();
  if (link !== "" && !HTTP_URL.test(link))
    errors.Link = "Link must start with http:// or https://.";
  const certificate = entry.Certificate.trim();
  if (certificate !== "" && !certificate.startsWith("/"))
    errors.Certificate = "Path must start with /, e.g. /documents/x.pdf.";
  return errors;
}

/**
 * Profile rules. Keys: `Name`, `Title.de`, …, `About.en`, and
 * `Socials.<i>.Url` for the social links (index within `Socials`) and
 * `Languages.<i>.Name.de` / `Languages.<i>.Level.en` etc. for the languages.
 */
export function validateProfile(profile: Profile): FieldErrors {
  const errors: FieldErrors = {};
  if (isBlank(profile.Name)) errors.Name = "Name is required.";
  for (const field of ["Title", "About"] as const) {
    for (const lang of ["de", "en"] as const) {
      if (isBlank(profile[field][lang]))
        errors[`${field}.${lang}`] = `${field} (${lang.toUpperCase()}) is required.`;
    }
  }
  const seen = new Set<string>();
  profile.Socials.forEach((link, index) => {
    const url = link.Url.trim();
    const key = `Socials.${index}.Url`;
    if (url === "") errors[key] = "URL is required (or remove the link).";
    else if (!HTTP_URL.test(url))
      errors[key] = "URL must start with http:// or https://.";
    else if (seen.has(link.Platform))
      errors[key] = "This platform is already listed.";
    seen.add(link.Platform);
  });
  (profile.Languages ?? []).forEach((item, index) => {
    for (const lang of ["de", "en"] as const) {
      if (isBlank(item.Name[lang]))
        errors[`Languages.${index}.Name.${lang}`] =
          `Language (${lang.toUpperCase()}) is required (or remove the row).`;
    }
    // The level is optional, but only in both languages or in neither.
    for (const [lang, other] of [["de", "en"], ["en", "de"]] as const) {
      if (isBlank(item.Level[lang]) && !isBlank(item.Level[other]))
        errors[`Languages.${index}.Level.${lang}`] =
          `Level (${lang.toUpperCase()}) is required when the ${other.toUpperCase()} level is set.`;
    }
  });
  return errors;
}

/** Runs `validate` on every entry and returns only the entries with errors. */
export function collectErrors<T>(
  items: T[],
  validate: (item: T) => FieldErrors,
): EntryErrors[] {
  return items
    .map((item, index) => ({ index, errors: validate(item) }))
    .filter((entry) => Object.keys(entry.errors).length > 0);
}
