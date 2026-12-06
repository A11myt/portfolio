import { getRedis } from "@/src/lib/redis";
import type { RateLimitPolicy } from "@/src/lib/rateLimit";

/**
 * Collects Content-Security-Policy violation reports sent by browsers to
 * `/api/csp-report` (see `report-uri` in `src/lib/csp.ts`), so a
 * policy that breaks something after a deploy shows up in the admin
 * dashboard instead of going unnoticed.
 *
 * Stored in Redis key `csp:reports` as one JSON array, newest first, grouped
 * by (directive, blocked URI, page) with a hit counter, capped at
 * `CSP_REPORTS_MAX` groups. URLs are reduced to origin + path (no query, no
 * fragment) so nothing a visitor typed ends up in storage; no IPs are kept.
 */
export const CSP_REPORTS_KEY = "csp:reports";
export const CSP_REPORTS_MAX = 20;

/** Browsers send a burst per page load at most; this only stops abuse. */
export const CSP_REPORT_RATE_LIMIT: RateLimitPolicy = {
  name: "csp-report",
  max: 30,
  windowSeconds: 10 * 60,
};

export interface CspViolation {
  /** `effectiveDirective`, e.g. "script-src-elem". */
  directive: string;
  /** "inline", "eval", or a URL reduced to origin + path. */
  blocked: string;
  /** Page the violation happened on (origin + path). */
  page: string;
  /** Script file + line that triggered it, when the browser says. */
  source?: string;
}

export interface CspReportGroup extends CspViolation {
  count: number;
  firstSeen: string;
  lastSeen: string;
}

const MAX_FIELD = 200;
/** One request may carry several reports (Reporting API batches them). */
const MAX_REPORTS_PER_REQUEST = 10;

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;

/** Origin + path of a URL; keywords like "inline"/"eval" pass through. */
export function sanitizeUri(value: string | undefined): string | undefined {
  if (!value) return undefined;
  let out: string;
  try {
    const url = new URL(value);
    out =
      url.protocol === "http:" || url.protocol === "https:"
        ? `${url.origin}${url.pathname}`
        : `${url.protocol}`; // data:, blob:, chrome-extension: …
  } catch {
    // Not a URL: "inline", "eval", "self", "wasm-eval", …
    out = value.split(/[?#\s]/)[0];
  }
  return out.slice(0, MAX_FIELD);
}

function normalize(raw: unknown): CspViolation | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  // report-uri uses kebab-case keys, the Reporting API camelCase.
  const directive =
    str(r.effectiveDirective) ??
    str(r["effective-directive"]) ??
    str(r["violated-directive"])?.split(" ")[0];
  const page = sanitizeUri(str(r.documentURL) ?? str(r["document-uri"]));
  if (!directive || !page) return null;
  const blocked =
    sanitizeUri(str(r.blockedURL) ?? str(r["blocked-uri"])) ?? "unknown";
  const file = sanitizeUri(str(r.sourceFile) ?? str(r["source-file"]));
  const line = r.lineNumber ?? r["line-number"];
  const source = file
    ? typeof line === "number" && Number.isFinite(line)
      ? `${file}:${line}`
      : file
    : undefined;
  return {
    directive: directive.slice(0, MAX_FIELD),
    blocked,
    page,
    ...(source ? { source } : {}),
  };
}

/**
 * Accepts both report formats:
 * - `report-uri` (Content-Type `application/csp-report`):
 *   `{ "csp-report": { "document-uri": …, "effective-directive": … } }`
 * - Reporting API (`report-to`, `application/reports+json`):
 *   `[{ "type": "csp-violation", "body": { "documentURL": …, … } }, …]`
 * The body may still be a string: Next's body parser only parses JSON for
 * `application/json`.
 */
export function parseCspReports(body: unknown): CspViolation[] {
  let data = body;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return [];
    }
  }
  const raws: unknown[] = Array.isArray(data)
    ? data
        .filter(
          (e): e is { type: string; body: unknown } =>
            !!e && typeof e === "object" && (e as { type?: unknown }).type === "csp-violation",
        )
        .map((e) => e.body)
    : data && typeof data === "object" && "csp-report" in data
      ? [(data as Record<string, unknown>)["csp-report"]]
      : [];
  return raws
    .slice(0, MAX_REPORTS_PER_REQUEST)
    .map(normalize)
    .filter((v): v is CspViolation => v !== null);
}

const sameGroup = (a: CspViolation, b: CspViolation) =>
  a.directive === b.directive && a.blocked === b.blocked && a.page === b.page;

/** Merges new violations into the stored groups (pure, for tests). */
export function mergeCspReports(
  existing: CspReportGroup[],
  violations: CspViolation[],
  at: Date = new Date(),
): CspReportGroup[] {
  const now = at.toISOString();
  let groups = [...existing];
  for (const v of violations) {
    const i = groups.findIndex((g) => sameGroup(g, v));
    const prev = i >= 0 ? groups[i] : undefined;
    const next: CspReportGroup = prev
      ? { ...prev, ...v, count: prev.count + 1, lastSeen: now }
      : { ...v, count: 1, firstSeen: now, lastSeen: now };
    if (i >= 0) groups.splice(i, 1);
    groups = [next, ...groups];
  }
  return groups.slice(0, CSP_REPORTS_MAX);
}

function isGroup(v: unknown): v is CspReportGroup {
  if (!v || typeof v !== "object") return false;
  const g = v as Record<string, unknown>;
  return (
    typeof g.directive === "string" &&
    typeof g.blocked === "string" &&
    typeof g.page === "string" &&
    typeof g.count === "number" &&
    typeof g.firstSeen === "string" &&
    typeof g.lastSeen === "string"
  );
}

/** Stored groups, newest first; empty without Redis or on errors. */
export async function getCspReports(): Promise<CspReportGroup[]> {
  const redis = getRedis();
  if (!redis) return [];
  try {
    const stored = await redis.get<unknown>(CSP_REPORTS_KEY);
    return Array.isArray(stored) ? stored.filter(isGroup) : [];
  } catch {
    return [];
  }
}

/**
 * Best effort: read-modify-write without a lock, so two reports arriving at
 * the same moment may lose one count. Good enough for "something broke".
 */
export async function recordCspReports(
  violations: CspViolation[],
  at: Date = new Date(),
): Promise<void> {
  const redis = getRedis();
  if (!redis || violations.length === 0) return;
  try {
    const existing = await getCspReports();
    await redis.set(CSP_REPORTS_KEY, mergeCspReports(existing, violations, at));
  } catch {
    // Reporting is informational only.
  }
}

/** Returns false if Redis is configured but the delete failed. */
export async function clearCspReports(): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return true;
  try {
    await redis.del(CSP_REPORTS_KEY);
    return true;
  } catch {
    return false;
  }
}
