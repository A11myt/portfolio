import { GithubProject, Job } from "@/src/types/Types";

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

  // Several older projects have no text yet; they may stay off the homepage,
  // but anything shown on the homepage needs both languages.
  if (project.frontPage) checkDescription(errors, project.Description);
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

/** Runs `validate` on every entry and returns only the entries with errors. */
export function collectErrors<T>(
  items: T[],
  validate: (item: T) => FieldErrors,
): EntryErrors[] {
  return items
    .map((item, index) => ({ index, errors: validate(item) }))
    .filter((entry) => Object.keys(entry.errors).length > 0);
}
