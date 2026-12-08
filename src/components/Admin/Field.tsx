import { ReactNode } from "react";

const inputClass = (invalid: boolean) =>
  `rounded border bg-[var(--color-surface)] px-2 py-1 ${
    invalid ? "border-[var(--color-danger)]" : "border-[var(--color-border)]"
  }`;

/**
 * Labelled text input / textarea for the admin forms. The error text sits
 * right under the field and is wired up via `aria-invalid` +
 * `aria-describedby`, so screen readers announce it with the field.
 */
export default function Field({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  required = false,
  multiline = false,
  rows = 3,
  placeholder,
}: {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  required?: boolean;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
}) {
  const errorId = `${id}-error`;
  const shared = {
    id,
    value,
    placeholder,
    onBlur,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
    "aria-required": required || undefined,
    className: inputClass(!!error),
  };

  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={id}>
        {label}
        {required && (
          <span aria-hidden="true" className="text-[var(--color-accent)]">
            {" "}
            *
          </span>
        )}
      </label>
      {multiline ? (
        <textarea
          {...shared}
          rows={rows}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input {...shared} onChange={(e) => onChange(e.target.value)} />
      )}
      {/* The line is always there (empty without an error), so an error
          appearing on blur doesn't push the controls below away from the
          pointer mid-click. */}
      <p id={errorId} className="min-h-4 text-xs text-[var(--color-danger)]">
        {error}
      </p>
    </div>
  );
}
