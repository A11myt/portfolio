import { GithubProject } from "@/src/types/Types";

/**
 * Parses a project's `Year` field (`"MM-YYYY"`) into a sortable number
 * (`YYYY * 12 + month index`). Returns `NaN` for malformed values so callers
 * can push them to the end instead of crashing.
 */
export function parseProjectYear(value: string): number {
  const match = /^\s*(\d{1,2})-(\d{4})\s*$/.exec(value);
  if (!match) return NaN;
  const month = parseInt(match[1], 10);
  const year = parseInt(match[2], 10);
  if (month < 1 || month > 12) return NaN;
  return year * 12 + (month - 1);
}

/** Returns a new array sorted by `Year`; malformed dates always go last. */
export function sortProjectsByYear(
  projects: GithubProject[],
  order: "asc" | "desc",
): GithubProject[] {
  return [...projects].sort((a, b) => {
    const ya = parseProjectYear(a.Year);
    const yb = parseProjectYear(b.Year);
    const aBad = Number.isNaN(ya);
    const bBad = Number.isNaN(yb);
    if (aBad || bBad) return aBad === bBad ? 0 : aBad ? 1 : -1;
    return order === "asc" ? ya - yb : yb - ya;
  });
}
