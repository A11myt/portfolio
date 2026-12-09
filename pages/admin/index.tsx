import { ChangeEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import AdminLayout from "@/src/components/Admin/AdminLayout";
import CspReports from "@/src/components/Admin/CspReports";
import PasswordForm from "@/src/components/Admin/PasswordForm";
import TwoFactorForm from "@/src/components/Admin/TwoFactorForm";
import { saveErrorMessage } from "@/src/components/Admin/saveErrorMessage";
import { ParsedBackup, parseBackup } from "@/src/lib/backup";
import type { ContentStatus } from "@/src/lib/content";
import type { AdminStatus } from "@/pages/api/admin/status";

const card =
  "flex flex-col gap-3 rounded border border-[var(--color-border)] bg-[var(--color-surface)]/50 p-4";
const button =
  "cursor-pointer rounded border border-[var(--color-border)] px-3 py-2 text-sm hover:border-[var(--color-accent)]/50 disabled:cursor-not-allowed disabled:opacity-50";

const REDIS_TEXT: Record<ContentStatus["redis"], string> = {
  connected: "Redis connected",
  "not-configured":
    "Redis not configured (REDIS_REST_URL / REDIS_REST_TOKEN) - saving is not possible",
  unreachable: "Redis unreachable - the site shows the seed files, saving will fail",
};

function SourceLine({
  label,
  info,
  seedFile,
}: {
  label: string;
  info: { source: ContentStatus["profile"]["source"]; count?: number };
  seedFile: string;
}) {
  return (
    <li>
      <span className="font-semibold">{label}:</span>{" "}
      {info.count !== undefined &&
        `${info.count} ${info.count === 1 ? "entry" : "entries"}, `}
      {info.source === "redis" ? (
        "from Redis"
      ) : (
        <>
          from the seed file <code>{seedFile}</code> (not saved in the admin
          yet)
        </>
      )}
    </li>
  );
}

const formatTime = (iso: string) => new Date(iso).toLocaleString();

function SessionInfo({ session }: { session: AdminStatus["session"] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      <dt className="font-semibold">Signed in</dt>
      <dd>{formatTime(session.loginAt)}</dd>
      <dt className="font-semibold">Expires</dt>
      <dd>
        {formatTime(session.expiresAt)} if idle (renewed while you work, at
        most until {formatTime(session.maxUntil)})
      </dd>
      <dt className="font-semibold">Recent logins</dt>
      <dd>
        {session.logins.length ? (
          <ul>
            {session.logins.map((at, i) => (
              <li key={i}>{formatTime(at)}</li>
            ))}
          </ul>
        ) : (
          "none recorded"
        )}
      </dd>
      <dt className="font-semibold">Last logout</dt>
      <dd>
        {session.lastLogout ? formatTime(session.lastLogout) : "none recorded"}
      </dd>
    </dl>
  );
}

export default function AdminDashboard() {
  const router = useRouter();
  const backupCodesLeft = router.query.backupCodesLeft;
  const backupCodeUsed =
    typeof backupCodesLeft === "string" && /^\d+$/.test(backupCodesLeft)
      ? Number(backupCodesLeft)
      : undefined;
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [pending, setPending] = useState<ParsedBackup | null>(null);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/status");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatus((await res.json()) as AdminStatus);
      setStatusError(false);
    } catch {
      setStatusError(true);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again
    setPending(null);
    if (!file) return;
    const result = parseBackup(await file.text());
    if (!result.ok) {
      setRestoreMessage(`Cannot restore ${file.name}: ${result.error}`);
      return;
    }
    setRestoreMessage(null);
    setPending(result.backup);
  };

  const restore = async () => {
    if (!pending) return;
    setRestoring(true);
    setRestoreMessage(null);
    const steps: [string, string, unknown][] = [
      ["Experience", "/api/admin/experience", pending.experience],
      ["Projects", "/api/admin/projects", pending.projects],
    ];
    // Version 1 backups have no profile: it stays as it is.
    if (pending.profile) steps.push(["Profile", "/api/admin/profile", pending.profile]);
    // Versions 1 and 2 have no education list: it stays as it is.
    if (pending.education)
      steps.push(["Education", "/api/admin/education", pending.education]);
    const done: string[] = [];
    try {
      for (const [label, endpoint, body] of steps) {
        const res = await fetch(endpoint, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const why = await saveErrorMessage(res);
          setRestoreMessage(
            `${label} could not be restored (${why})` +
              (done.length ? ` - ${done.join(", ")} already restored.` : "."),
          );
          return;
        }
        done.push(label);
      }
      setPending(null);
      setRestoreMessage("Backup restored. The public pages are updated.");
    } catch {
      setRestoreMessage(
        "Network error during restore" +
          (done.length ? ` - ${done.join(", ")} already restored.` : "."),
      );
    } finally {
      setRestoring(false);
      void loadStatus();
    }
  };

  return (
    <AdminLayout title="Dashboard">
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <div className="flex flex-col gap-3">
          <Link href="/admin/profile" className={`${card} hover:border-[var(--color-accent)]/50`}>
            Edit Profile
          </Link>
          <Link href="/admin/experience" className={`${card} hover:border-[var(--color-accent)]/50`}>
            Manage Experience
          </Link>
          <Link href="/admin/projects" className={`${card} hover:border-[var(--color-accent)]/50`}>
            Manage Projects
          </Link>
          <Link href="/admin/education" className={`${card} hover:border-[var(--color-accent)]/50`}>
            Manage Education
          </Link>
          {/* Public page, so a plain link in a new tab (keeps unsaved admin state). */}
          <a
            href="/cv"
            target="_blank"
            rel="noopener"
            className={`${card} hover:border-[var(--color-accent)]/50`}
          >
            View / print CV ↗
            <span className="block text-sm text-[var(--color-text-secondary)]">
              Built from profile, experience and the projects marked &quot;Show on CV&quot;.
            </span>
          </a>
        </div>

        <section aria-labelledby="status-heading" className={card}>
          <h2 id="status-heading" className="text-lg font-bold">
            Status
          </h2>
          {statusError && <p role="alert">Could not load the status.</p>}
          {!status && !statusError && <p>Loading...</p>}
          {status && (
            <>
              <p className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className={`mt-2 inline-block h-2 w-2 shrink-0 rounded-full ${
                    status.redis === "connected"
                      ? "bg-[var(--color-accent)]"
                      : "bg-[var(--color-danger)]"
                  }`}
                />
                {REDIS_TEXT[status.redis]}
              </p>
              <ul className="flex flex-col gap-1 text-sm text-[var(--color-text-secondary)]">
                <SourceLine
                  label="Profile"
                  info={status.profile}
                  seedFile="data/Profile.json"
                />
                <SourceLine
                  label="Experience"
                  info={status.experience}
                  seedFile="data/Experience.json"
                />
                <SourceLine
                  label="Projects"
                  info={status.projects}
                  seedFile="data/Projects.json"
                />
                <SourceLine
                  label="Education"
                  info={status.education}
                  seedFile="data/Education.json"
                />
              </ul>
            </>
          )}
        </section>

        <section aria-labelledby="session-heading" className={card}>
          <h2 id="session-heading" className="text-lg font-bold">
            Session
          </h2>
          {status ? (
            <>
              <SessionInfo session={status.session} />
              <p className="text-sm text-[var(--color-text-secondary)]">
                Don&apos;t recognize a login? Change the password below - that
                ends every other admin session on all devices.
              </p>
            </>
          ) : (
            !statusError && <p>Loading...</p>
          )}
        </section>

        <section aria-labelledby="password-heading" className={card}>
          <h2 id="password-heading" className="text-lg font-bold">
            Password
          </h2>
          <PasswordForm
            status={status?.password}
            redisConfigured={status?.redis !== "not-configured"}
            onChanged={() => void loadStatus()}
          />
        </section>

        <section aria-labelledby="two-factor-heading" className={card}>
          <h2 id="two-factor-heading" className="text-lg font-bold">
            Two-factor login
          </h2>
          <TwoFactorForm
            redisConfigured={status ? status.redis !== "not-configured" : true}
            backupCodeUsed={backupCodeUsed}
          />
        </section>

        <section aria-labelledby="csp-heading" className={card}>
          <h2 id="csp-heading" className="text-lg font-bold">
            Security policy reports
          </h2>
          <CspReports redisConfigured={status?.redis !== "not-configured"} />
        </section>

        <section aria-labelledby="backup-heading" className={card}>
          <h2 id="backup-heading" className="text-lg font-bold">
            Backup
          </h2>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Download the profile and all Experience, Projects and Education content as
            one JSON file, or restore such a file. A restore replaces them
            completely and goes through the same checks as saving in the
            editors.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <a href="/api/admin/backup" download className={button}>
              Download backup
            </a>
            <label
              className={`${button} focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--color-accent)]`}
            >
              Restore from file...
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleFile}
                className="sr-only"
              />
            </label>
          </div>
          {pending && (
            <div className="flex flex-col gap-2 rounded border border-[var(--color-accent)]/50 p-3 text-sm">
              <p>
                Backup
                {pending.exportedAt
                  ? ` from ${new Date(pending.exportedAt).toLocaleString()}`
                  : ""}{" "}
                with {pending.experience.length} experience entries,{" "}
                {pending.projects.length} projects,{" "}
                {pending.education
                  ? `${pending.education.length} education ${pending.education.length === 1 ? "entry" : "entries"}`
                  : "no education list (older format - the current one stays)"}{" "}
                and{" "}
                {pending.profile
                  ? "the profile"
                  : "no profile (older format - the current profile stays)"}
                . Restoring replaces the current content
                {status
                  ? ` (${status.experience.count} experience entries, ${status.projects.count} projects, ${status.education.count} education entries)`
                  : ""}
                .
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={restore}
                  disabled={restoring}
                  className="cursor-pointer rounded bg-[var(--color-accent)] px-4 py-2 font-semibold text-[var(--color-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {restoring ? "Restoring..." : "Restore this backup"}
                </button>
                <button
                  type="button"
                  onClick={() => setPending(null)}
                  disabled={restoring}
                  className={button}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          <p role="status" className="text-sm text-[var(--color-text-secondary)]">
            {restoreMessage}
          </p>
        </section>
      </div>
    </AdminLayout>
  );
}
