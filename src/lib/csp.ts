import { createHash } from "node:crypto";
import { THEME_INIT_SCRIPT } from "./themeScript";

/** Receiver for violation reports (pages/api/csp-report.ts). */
export const CSP_REPORT_PATH = "/api/csp-report";

/** CSP source expression (`'sha256-…'`) for an inline script's exact text. */
export function scriptHashSource(script: string): string {
  return `'sha256-${createHash("sha256").update(script, "utf8").digest("base64")}'`;
}

/**
 * Content-Security-Policy for every response.
 *
 * - Scripts: only same-origin files plus the theme init script by hash. All
 *   pages are static (`getStaticProps`), so a per-request nonce isn't an
 *   option; the hash is computed from `THEME_INIT_SCRIPT` at build time.
 *   `__NEXT_DATA__` and the JSON-LD blocks are data (`type="application/json"`
 *   / `ld+json`), not executed, so the policy doesn't apply to them.
 * - Vercel Analytics / Speed Insights load from `/_vercel/*` and report to the
 *   same origin in production, so `'self'` covers them.
 * - Styles need `'unsafe-inline'`: React `style={…}` props and Font Awesome's
 *   runtime `<style>` tag. Inline styles can't run code.
 * - `next dev` needs `eval` (React Refresh) and a websocket for HMR, and the
 *   Vercel packages load their debug scripts from `va.vercel-scripts.com`
 *   outside production, so `dev: true` relaxes exactly that.
 * - Violations are reported to `/api/csp-report` (shown in the admin
 *   dashboard) via `report-uri` only. Deliberately no `report-to`: Chromium
 *   then ignores `report-uri` and queues reports through the Reporting API,
 *   which in testing delivered nothing within 75 s, while `report-uri` posts
 *   immediately in every browser. The receiver understands both formats, so
 *   adding `report-to` later is only a header change.
 */
export function buildContentSecurityPolicy({ dev = false }: { dev?: boolean } = {}): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", scriptHashSource(THEME_INIT_SCRIPT), ...(dev ? ["'unsafe-eval'", "https://va.vercel-scripts.com"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", ...(dev ? ["ws:", "wss:"] : [])],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "manifest-src": ["'self'"],
    "report-uri": [CSP_REPORT_PATH],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

