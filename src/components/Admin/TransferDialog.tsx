import { useEffect, useMemo, useRef, useState } from "react";
import Field from "./Field";
import { saveErrorMessage } from "./saveErrorMessage";
import type { FieldErrors } from "@/src/lib/contentRules";
import { getField, setField } from "@/src/lib/transfer";

/**
 * Moves one entry into another admin list (Experience ⇄ Education). The
 * converted entry is checked against the target's content rules; fields
 * that still fail (e.g. the degree a job doesn't have) are asked for here.
 *
 * Order is chosen so nothing gets lost: first the target list is loaded
 * fresh and saved with the entry appended, only then `onCopied` removes it
 * from the source list. If that second step fails, the entry exists in both
 * lists and the dialog says so.
 */
export default function TransferDialog<T extends object>({
  initial,
  name,
  targetLabel,
  targetEndpoint,
  targetHref,
  validate,
  labels,
  dropped,
  onCopied,
  onClose,
}: {
  /** Already converted to the target type. */
  initial: T;
  /** Shown in the heading, e.g. the company name. */
  name: string;
  targetLabel: string;
  targetEndpoint: string;
  targetHref: string;
  validate: (item: T) => FieldErrors;
  /** Labels for the content-rule keys that may need input. */
  labels: Record<string, string>;
  /** Filled fields the target type has no place for. */
  dropped: string[];
  /** Removes the entry from the source list; returns an error or null. */
  onCopied: () => Promise<string | null>;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [entry, setEntry] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Fields asked for = whatever the target rules flag on the converted
  // entry. Fixed when the dialog opens so a field doesn't vanish mid-typing.
  const [askFor] = useState(() => Object.keys(validate(initial)));
  const errors = useMemo(() => validate(entry), [entry, validate]);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const remaining = Object.keys(errors).length;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const confirm = async () => {
    if (remaining > 0) {
      setTouched(new Set(askFor));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const current = await fetch(targetEndpoint);
      if (!current.ok) {
        setError(`Could not load ${targetLabel} (HTTP ${current.status}). Nothing was changed.`);
        return;
      }
      const list = (await current.json()) as T[];
      const saved = await fetch(targetEndpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([...list, entry]),
      });
      if (!saved.ok) {
        setError(`${await saveErrorMessage(saved)} Nothing was changed.`);
        return;
      }
      const removeError = await onCopied();
      if (removeError) {
        setError(
          `Added to ${targetLabel}, but not removed here (${removeError}). Delete it here by hand.`,
        );
        return;
      }
      onClose();
    } catch {
      setError("Network error. Check both lists before trying again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="transfer-title"
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else onClose();
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-5 text-[var(--color-text-primary)] backdrop:bg-black/60"
    >
      <form
        method="dialog"
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void confirm();
        }}
      >
        <h2 id="transfer-title" className="text-lg font-semibold">
          Move &quot;{name.trim() || "(untitled)"}&quot; to {targetLabel}
        </h2>
        <p className="text-sm text-[var(--color-text-secondary)]">
          The entry is added at the end of {targetLabel} and removed here; both
          lists are saved right away. Reorder it there with ↑/↓.
        </p>
        {askFor.map((key) => (
          <Field
            key={key}
            id={`transfer-${key.replace(".", "-")}`}
            label={labels[key] ?? key}
            required
            multiline={key.startsWith("Description")}
            value={getField(entry, key)}
            onChange={(value) => setEntry((prev) => setField(prev, key, value))}
            onBlur={() => setTouched((prev) => new Set(prev).add(key))}
            error={touched.has(key) ? errors[key] : undefined}
          />
        ))}
        {dropped.length > 0 && (
          <div className="text-sm">
            <p>{targetLabel} entries have no field for:</p>
            <ul className="list-disc pl-5 text-[var(--color-text-secondary)]">
              {dropped.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="text-[var(--color-text-secondary)]">
              This will be lost. Copy it first if you still need it.
            </p>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {error}{" "}
            {error.startsWith("Added to") && (
              <a href={targetHref} className="underline">
                Open {targetLabel}
              </a>
            )}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="cursor-pointer rounded border border-[var(--color-border)] px-3 py-2 text-sm hover:border-[var(--color-accent)]/50 disabled:opacity-50"
          >
            {error?.startsWith("Added to") ? "Close" : "Cancel"}
          </button>
          {!error?.startsWith("Added to") && (
            <button
              type="submit"
              disabled={busy}
              className="cursor-pointer rounded bg-[var(--color-accent)] px-4 py-2 font-semibold text-[var(--color-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Moving..." : `Move to ${targetLabel}`}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
