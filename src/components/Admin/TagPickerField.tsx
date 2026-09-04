import { useState } from "react";
import TagPickerModal from "./TagPickerModal";

export default function TagPickerField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string[];
  options: string[];
  onChange: (tags: string[]) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-1 text-sm">
      <span>{label}</span>
      <div className="flex flex-wrap items-center gap-2 rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
        {value.length === 0 && (
          <span className="text-[var(--color-text-tertiary)]">
            None selected
          </span>
        )}
        {value.map((tag) => (
          <span
            key={tag}
            className="rounded-full border border-[var(--color-border)] px-2 py-0.5 text-xs text-[var(--color-text-primary)]"
          >
            {tag}
          </span>
        ))}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="ml-auto cursor-pointer rounded border border-[var(--color-border)] px-2 py-1 text-xs hover:border-[var(--color-accent)]/50"
        >
          Manage
        </button>
      </div>
      {open && (
        <TagPickerModal
          options={options}
          selected={value}
          onChange={onChange}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
