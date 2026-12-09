import { Education, Job } from "@/src/types/Types";

/**
 * Converting entries between the Experience and Education lists, so an
 * apprenticeship that was entered as a job (or the other way round) can be
 * moved in the admin without retyping it. Pure functions; the admin's
 * transfer dialog asks for whatever the target's content rules still miss.
 */

/**
 * Job → education entry. Company/period/description/reference carry over;
 * the degree is unknown and stays empty (the dialog asks for it). The
 * stack has no counterpart and is reported by `droppedFromJob`.
 */
export function jobToEducation(job: Job): Education {
  return {
    Institution: job.Company,
    Degree: { de: "", en: "" },
    Period: job.Belonging,
    Location: "",
    Description: { ...job.Description },
    Link: "",
    Certificate: job.EmployeeReferences ?? "",
  };
}

/**
 * Education entry → job. A job needs a description in both languages; where
 * one is empty, the degree is used instead so nothing typed gets lost.
 */
export function educationToJob(entry: Education): Job {
  return {
    Company: entry.Institution,
    Belonging: entry.Period,
    Description: {
      de: entry.Description.de.trim() ? entry.Description.de : entry.Degree.de,
      en: entry.Description.en.trim() ? entry.Description.en : entry.Degree.en,
    },
    Stack: [],
    EmployeeReferences: entry.Certificate,
  };
}

/** Human-readable list of filled fields a job loses when moved. */
export function droppedFromJob(job: Job): string[] {
  return job.Stack.length > 0 ? [`Stack (${job.Stack.join(", ")})`] : [];
}

/** Human-readable list of filled fields an education entry loses when moved. */
export function droppedFromEducation(entry: Education): string[] {
  const dropped: string[] = [];
  const degreeKept =
    !entry.Description.de.trim() || !entry.Description.en.trim();
  if (!degreeKept && (entry.Degree.de.trim() || entry.Degree.en.trim()))
    dropped.push(`Degree (${entry.Degree.en.trim() || entry.Degree.de.trim()})`);
  if (entry.Location.trim()) dropped.push(`Location (${entry.Location.trim()})`);
  if (entry.Link.trim()) dropped.push(`Website (${entry.Link.trim()})`);
  return dropped;
}

/** Reads a field by content-rule key ("Company", "Degree.de"). */
export function getField(item: object, key: string): string {
  let value: unknown = item;
  for (const part of key.split(".")) {
    value = (value as Record<string, unknown> | undefined)?.[part];
  }
  return typeof value === "string" ? value : "";
}

/** Returns a copy with the field at a content-rule key ("Degree.de") set. */
export function setField<T extends object>(item: T, key: string, value: string): T {
  const [head, ...rest] = key.split(".");
  const record = item as Record<string, unknown>;
  if (rest.length === 0) return { ...item, [head]: value };
  const inner = (record[head] ?? {}) as object;
  return { ...item, [head]: setField(inner, rest.join("."), value) };
}
