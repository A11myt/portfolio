import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  TwoFactorAction,
  TwoFactorField,
  TwoFactorResponse,
} from "@/pages/api/admin/two-factor";
import type { TwoFactorStatus } from "@/src/lib/twoFactor";
import QrCode from "./QrCode";

const button =
  "cursor-pointer rounded border border-[var(--color-border)] px-3 py-2 text-sm hover:border-[var(--color-accent)]/50 disabled:cursor-not-allowed disabled:opacity-50";
const primary =
  "cursor-pointer rounded bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-[var(--color-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50";
const inputClass = (invalid: boolean) =>
  `rounded border bg-[var(--color-surface)] px-2 py-1 ${
    invalid ? "border-[var(--color-danger)]" : "border-[var(--color-border)]"
  }`;

type Mode = "idle" | "setup" | "regenerate" | "disable";
type Errors = Partial<Record<TwoFactorField, string>>;

function Input({
  id,
  label,
  type,
  autoComplete,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  type: "text" | "password";
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={inputClass(!!error)}
      />
      {/* The line is always there (empty without an error), so an error
          appearing on blur doesn't push the controls below away from the
          pointer mid-click. */}
      <p id={errorId} className="min-h-4 text-xs text-[var(--color-danger)]">
        {error}
      </p>
    </div>
  );
}

/** "ABCDEFGH..." → "ABCD EFGH ..." for typing it into an app by hand. */
const groupSecret = (secret: string) => secret.replace(/(.{4})(?=.)/g, "$1 ");

/**
 * Dashboard section for the optional two-factor login (TOTP): set up with
 * any authenticator app (QR code, link or key), one-time backup codes,
 * regenerate, turn off.
 */
export default function TwoFactorForm({
  redisConfigured = true,
  backupCodeUsed,
}: {
  redisConfigured?: boolean;
  /** Set after a login with a backup code: how many are left. */
  backupCodeUsed?: number;
}) {
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [mode, setMode] = useState<Mode>("idle");
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [codes, setCodes] = useState<string[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/two-factor");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatus(((await res.json()) as TwoFactorResponse).status ?? null);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    if (redisConfigured) void load();
  }, [load, redisConfigured]);

  const reset = (next: Mode) => {
    setMode(next);
    setCode("");
    setPassword("");
    setErrors({});
    setMessage(null);
  };

  const post = async (action: TwoFactorAction, body: object = {}) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/two-factor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...body }),
      });
      const data = (await res.json().catch(() => ({}))) as TwoFactorResponse;
      if (res.ok) return data;
      if (res.status === 401) {
        setMessage("Session expired: log in again.");
      } else if (data.field) {
        setErrors({ [data.field]: data.error });
      } else {
        setMessage(`Not done (HTTP ${res.status})${data.error ? `: ${data.error}` : ""}.`);
      }
    } catch {
      setMessage("Network error - nothing was changed.");
    } finally {
      setBusy(false);
    }
    return null;
  };

  const startSetup = async () => {
    reset("setup");
    setCodes(null);
    const data = await post("setup");
    if (data?.secret && data.uri) setSetup({ secret: data.secret, uri: data.uri });
    else setMode("idle");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Errors = {};
    if (!code.trim()) found.code = "Enter the code from your app.";
    if (mode === "disable" && !password) found.password = "Enter your password.";
    setErrors(found);
    if (Object.keys(found).length) return;

    if (mode === "setup") {
      const data = await post("enable", { code });
      if (!data) return;
      setSetup(null);
      setCodes(data.backupCodes ?? null);
      setStatus(data.status ?? null);
      reset("idle");
      setMessage(
        data.revoked
          ? "Two-factor login is on. All other sessions were logged out."
          : "Two-factor login is on.",
      );
    } else if (mode === "regenerate") {
      const data = await post("regenerate", { code });
      if (!data) return;
      setCodes(data.backupCodes ?? null);
      setStatus(data.status ?? null);
      reset("idle");
      setMessage("New backup codes created - the old ones no longer work.");
    } else if (mode === "disable") {
      const data = await post("disable", { code, password });
      if (!data) return;
      setCodes(null);
      setStatus(data.status ?? null);
      reset("idle");
      setMessage("Two-factor login is off.");
    }
  };

  if (!redisConfigured) {
    return (
      <p className="text-sm text-[var(--color-text-secondary)]">
        Two-factor login needs Redis (REDIS_REST_URL / REDIS_REST_TOKEN).
      </p>
    );
  }
  if (loadError) return <p role="alert">Could not load the two-factor status.</p>;
  if (!status) return <p>Loading...</p>;
  if (status.state === "unavailable") {
    return <p role="alert">Storage unreachable - two-factor status unknown.</p>;
  }

  return (
    <div className="flex flex-col gap-3 text-sm">
      {typeof backupCodeUsed === "number" && (
        <p role="alert" className="text-[var(--color-danger)]">
          You signed in with a backup code. {backupCodeUsed} left
          {backupCodeUsed <= 3 ? " - create new ones soon." : "."}
        </p>
      )}
      <p className="text-[var(--color-text-secondary)]">
        {status.state === "on" ? (
          <>
            On since {new Date(status.enabledAt).toLocaleString()}.{" "}
            {status.backupCodesLeft} backup{" "}
            {status.backupCodesLeft === 1 ? "code" : "codes"} left.
          </>
        ) : (
          <>
            Off. With two-factor login, signing in also needs a code from an
            authenticator app (e.g. Aegis, 2FAS, Google Authenticator).
          </>
        )}
      </p>

      {codes && (
        <div className="flex flex-col gap-2 rounded border border-[var(--color-accent)] p-3">
          <p className="font-semibold">
            Backup codes - save them now (password manager or print), they are
            shown only once. Each works once instead of an app code.
          </p>
          <ul
            aria-label="Backup codes"
            className="grid grid-cols-2 gap-1 font-mono"
          >
            {codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div>
            <button type="button" className={button} onClick={() => setCodes(null)}>
              I saved them
            </button>
          </div>
        </div>
      )}

      {mode === "idle" && (
        <div className="flex flex-wrap gap-2">
          {status.state === "off" ? (
            <button type="button" className={primary} disabled={busy} onClick={startSetup}>
              Set up two-factor login
            </button>
          ) : (
            <>
              <button type="button" className={button} onClick={() => reset("regenerate")}>
                New backup codes
              </button>
              <button type="button" className={button} onClick={() => reset("disable")}>
                Turn off
              </button>
            </>
          )}
        </div>
      )}

      {mode !== "idle" && (mode !== "setup" || setup) && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          {mode === "setup" && setup && (
            <ol className="flex list-decimal flex-col gap-2 pl-5">
              <li>
                Scan this code with your authenticator app:
                <div className="mt-2">
                  <QrCode value={setup.uri} label="QR code for the authenticator app" />
                </div>
              </li>
              <li>
                On this phone:{" "}
                <a href={setup.uri} className="text-[var(--color-accent)] underline">
                  open in authenticator app
                </a>
                . Or add an account by hand with this key (time-based, 6
                digits):
                <code
                  data-testid="totp-secret"
                  className="mt-1 block break-all font-mono"
                >
                  {groupSecret(setup.secret)}
                </code>
              </li>
              <li>Enter the code the app shows to confirm.</li>
            </ol>
          )}
          {mode === "disable" && (
            <Input
              id="two-factor-password"
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
              error={errors.password}
            />
          )}
          <Input
            id="two-factor-code"
            label={
              mode === "setup"
                ? "Code from the app"
                : "Code from the app (or a backup code)"
            }
            type="text"
            autoComplete="one-time-code"
            value={code}
            onChange={setCode}
            error={errors.code}
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={primary} disabled={busy}>
              {mode === "setup"
                ? "Turn on"
                : mode === "regenerate"
                  ? "Create new backup codes"
                  : "Turn off two-factor login"}
            </button>
            <button
              type="button"
              className={button}
              onClick={() => {
                setSetup(null);
                reset("idle");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <p role="status" className="text-[var(--color-text-secondary)]">
        {message}
      </p>
    </div>
  );
}
