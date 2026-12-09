import { FormEvent, useState } from "react";
import { newPasswordError } from "@/src/lib/passwordRules";
import type { PasswordStatus } from "@/src/lib/password";
import type {
  PasswordChangeError,
  PasswordChangeField,
} from "@/pages/api/admin/password";

const inputClass = (invalid: boolean) =>
  `rounded border bg-[var(--color-surface)] px-2 py-1 ${
    invalid ? "border-[var(--color-danger)]" : "border-[var(--color-border)]"
  }`;

type Errors = Partial<Record<PasswordChangeField | "confirm", string>>;

function PasswordInput({
  id,
  label,
  autoComplete,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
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
        type="password"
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

function sourceText(status: PasswordStatus | undefined): string | null {
  if (!status) return null;
  switch (status.source) {
    case "redis":
      return `Set in the admin on ${new Date(status.changedAt).toLocaleString()}.`;
    case "env":
      return "Comes from the ADMIN_PASSWORD_HASH env var (never changed here).";
    case "unknown":
      return "Storage unreachable - cannot tell where the password comes from.";
  }
}

/**
 * Dashboard section to change the admin password. Uses the same rules as the
 * API (`newPasswordError`); on success every other session is logged out.
 */
export default function PasswordForm({
  status,
  redisConfigured = true,
  onChanged,
}: {
  status?: PasswordStatus;
  /** Without Redis the password can only be changed via the env var. */
  redisConfigured?: boolean;
  onChanged: () => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const found: Errors = {};
    if (!current) found.currentPassword = "Enter the current password.";
    const rule = newPasswordError(next);
    if (rule) found.newPassword = rule;
    else if (next === current) {
      found.newPassword = "The new password must differ from the current one.";
    }
    if (confirm !== next) found.confirm = "The passwords don't match.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const res = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      if (res.ok) {
        const body = (await res.json()) as { revoked?: boolean };
        setCurrent("");
        setNext("");
        setConfirm("");
        setMessage(
          body.revoked
            ? "Password changed. All other sessions were logged out."
            : "Password changed, but other sessions could not be logged out - they end on their own after 24 h idle.",
        );
        onChanged();
        return;
      }
      if (res.status === 401) {
        setMessage("Session expired: log in again, then change the password.");
        return;
      }
      const body = (await res.json().catch(() => ({}))) as Partial<PasswordChangeError>;
      if (body.field) {
        setErrors({ [body.field]: body.error });
      } else {
        setMessage(`Not changed (HTTP ${res.status})${body.error ? `: ${body.error}` : ""}.`);
      }
    } catch {
      setMessage("Network error - the password was not changed.");
    } finally {
      setBusy(false);
    }
  };

  const info = sourceText(status);
  if (!redisConfigured) {
    return (
      <p className="text-sm text-[var(--color-text-secondary)]">
        {info} Changing it here needs Redis (REDIS_REST_URL /
        REDIS_REST_TOKEN); without it, set a new ADMIN_PASSWORD_HASH and
        redeploy.
      </p>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      {info && (
        <p className="text-sm text-[var(--color-text-secondary)]">{info}</p>
      )}
      <PasswordInput
        id="password-current"
        label="Current password"
        autoComplete="current-password"
        value={current}
        onChange={setCurrent}
        error={errors.currentPassword}
      />
      <PasswordInput
        id="password-new"
        label="New password (at least 12 characters)"
        autoComplete="new-password"
        value={next}
        onChange={setNext}
        error={errors.newPassword}
      />
      <PasswordInput
        id="password-confirm"
        label="Repeat new password"
        autoComplete="new-password"
        value={confirm}
        onChange={setConfirm}
        error={errors.confirm}
      />
      <div>
        <button
          type="submit"
          disabled={busy}
          className="cursor-pointer rounded bg-[var(--color-accent)] px-4 py-2 font-semibold text-[var(--color-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Changing..." : "Change password"}
        </button>
      </div>
      <p role="status" className="text-sm text-[var(--color-text-secondary)]">
        {message}
      </p>
    </form>
  );
}
