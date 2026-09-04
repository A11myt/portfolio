import { useState } from "react";

export default function TagPickerModal({
  options,
  selected,
  onChange,
  onClose,
}: {
  options: string[];
  selected: string[];
  onChange: (tags: string[]) => void;
  onClose: () => void;
}) {
  const [newTag, setNewTag] = useState("");

  const toggle = (tag: string) => {
    onChange(
      selected.includes(tag)
        ? selected.filter((t) => t !== tag)
        : [...selected, tag],
    );
  };

  const addNewTag = () => {
    const trimmed = newTag.trim();
    if (!trimmed) return;
    if (!selected.includes(trimmed)) {
      onChange([...selected, trimmed]);
    }
    setNewTag("");
  };

  const allTags = Array.from(new Set([...options, ...selected])).sort((a, b) =>
    a.localeCompare(b),
  );

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-md flex-col gap-4 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-[var(--color-text-primary)]">
          Select technologies
        </h2>

        <div className="flex flex-wrap gap-2">
          {allTags.length === 0 && (
            <p className="text-sm text-[var(--color-text-tertiary)]">
              No technologies yet — add one below.
            </p>
          )}
          {allTags.map((tag) => {
            const active = selected.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggle(tag)}
                className={`cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors duration-200 ${
                  active
                    ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                    : "border-[var(--color-border)] text-[var(--color-text-primary)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <input
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addNewTag();
              }
            }}
            placeholder="Add new..."
            className="flex-1 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-sm text-[var(--color-text-primary)]"
          />
          <button
            type="button"
            onClick={addNewTag}
            className="cursor-pointer rounded border border-[var(--color-border)] px-3 py-1 text-sm hover:border-[var(--color-accent)]/50"
          >
            + Add
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer self-end rounded bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-[var(--color-accent-contrast)]"
        >
          Done
        </button>
      </div>
    </div>
  );
}
