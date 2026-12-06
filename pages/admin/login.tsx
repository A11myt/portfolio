import { FormEvent, useState } from "react";
import { useRouter } from "next/router";
import Seo from "@/src/components/Seo";
import type { LoginError } from "@/pages/api/admin/login";

const inputClass =
  "rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none";

export default function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  // Shown once the server says the password was right but 2FA is on.
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(needsCode ? { password, code } : { password }),
    });

    setSubmitting(false);

    if (res.status === 429) {
      setError("Too many attempts. Please wait 15 minutes and try again.");
      return;
    }
    if (res.status === 503) {
      setError("Session store unavailable. Please try again later.");
      return;
    }
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as Partial<LoginError>;
      if (body.twoFactor) {
        setError(
          needsCode && code.trim()
            ? "Wrong or already used code."
            : null,
        );
        setNeedsCode(true);
        setCode("");
        return;
      }
      setError("Wrong password.");
      return;
    }

    const body = (await res.json().catch(() => ({}))) as {
      backupCodesLeft?: number;
    };
    router.push(
      typeof body.backupCodesLeft === "number"
        ? `/admin?backupCodesLeft=${body.backupCodesLeft}`
        : "/admin",
    );
  };

  return (
    <div
      className="bg-grid flex min-h-screen items-center justify-center px-6"
      style={{ width: "100%" }}
    >
      <Seo title="Admin Login" path="/admin/login" noindex />
      <form
        onSubmit={handleSubmit}
        className="flex w-full max-w-sm flex-col gap-4 rounded border border-[var(--color-border)] bg-[var(--color-surface)]/50 p-6 backdrop-blur"
      >
        <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">
          Admin Login
        </h1>
        <input
          type="password"
          aria-label="Password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setNeedsCode(false);
          }}
          placeholder="Password"
          className={inputClass}
        />
        {needsCode && (
          <div className="flex flex-col gap-1">
            <label
              htmlFor="login-code"
              className="text-sm text-[var(--color-text-secondary)]"
            >
              Code from your authenticator app (or a backup code)
            </label>
            <input
              id="login-code"
              type="text"
              inputMode="text"
              autoComplete="one-time-code"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              className={inputClass}
            />
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-[var(--color-accent)] px-3 py-2 font-semibold text-[var(--color-accent-contrast)] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}
