import { useCallback, useEffect, useState } from "react";
import type { CspReportGroup } from "@/src/lib/cspReport";

const button =
  "cursor-pointer rounded border border-[var(--color-border)] px-3 py-2 text-sm hover:border-[var(--color-accent)]/50 disabled:cursor-not-allowed disabled:opacity-50";

const formatTime = (iso: string) => new Date(iso).toLocaleString();

/**
 * Dashboard section listing the CSP violations browsers reported to
 * /api/csp-report. Empty is the normal state; anything here after a deploy
 * means the policy in src/lib/csp.ts blocks something the site needs (or a
 * visitor's browser extension tripped it).
 */
export default function CspReports({ redisConfigured }: { redisConfigured: boolean }) {
  const [reports, setReports] = useState<CspReportGroup[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/csp-reports");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setReports(((await res.json()) as { reports: CspReportGroup[] }).reports);
      setMessage(null);
    } catch {
      setMessage("Could not load the reports.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const clear = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/csp-reports", { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setReports([]);
      setMessage("Reports cleared.");
    } catch {
      setMessage("Could not clear the reports.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="text-sm text-[var(--color-text-secondary)]">
        Browsers report here when the Content-Security-Policy blocks something.
        {redisConfigured
          ? " The last 20 distinct violations are kept (page and file paths only, no visitor data)."
          : " Without Redis they only appear in the Vercel function logs."}
      </p>
      {reports === null && !message && <p>Loading...</p>}
      {reports && reports.length === 0 && <p className="text-sm">No violations reported.</p>}
      {reports && reports.length > 0 && (
        <>
          <ul aria-label="CSP violations" className="flex flex-col gap-2 text-sm">
            {reports.map((r) => (
              <li
                key={`${r.directive} ${r.blocked} ${r.page}`}
                className="flex flex-col gap-0.5 rounded border border-[var(--color-border)] p-2"
              >
                <span>
                  <code className="font-semibold">{r.directive}</code> blocked{" "}
                  <code className="break-all">{r.blocked}</code>
                </span>
                <span className="break-all text-[var(--color-text-secondary)]">
                  on {r.page}
                  {r.source ? ` (from ${r.source})` : ""}
                </span>
                <span className="text-[var(--color-text-secondary)]">
                  {r.count}× · last {formatTime(r.lastSeen)}
                  {r.count > 1 ? ` · first ${formatTime(r.firstSeen)}` : ""}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Entries from a single visitor with an odd <code>blocked</code> value
            (e.g. <code>chrome-extension:</code>) are usually browser extensions
            and can be ignored.
          </p>
          <div>
            <button type="button" onClick={clear} disabled={busy} className={button}>
              {busy ? "Clearing..." : "Clear reports"}
            </button>
          </div>
        </>
      )}
      <p role="status" className="text-sm text-[var(--color-text-secondary)]">
        {message}
      </p>
    </>
  );
}
