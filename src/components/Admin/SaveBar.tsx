/**
 * Sticky footer of the admin editors: add/save buttons, unsaved-changes
 * marker, save result and - after a successful save - a link to the public
 * page that was just revalidated.
 */
export default function SaveBar({
  onAdd,
  onSave,
  saving,
  dirty,
  message,
  viewHref,
  savedOk,
  removedLabel = null,
  onUndo,
  saveLabel = "Save All",
}: {
  /** Omitted for single-document editors (no "Add entry" button). */
  onAdd?: () => void;
  onSave: () => void;
  saving: boolean;
  dirty: boolean;
  message: string | null;
  viewHref: string;
  savedOk: boolean;
  /** Name of the last deleted entry; shows an Undo button while set. */
  removedLabel?: string | null;
  onUndo?: () => void;
  saveLabel?: string;
}) {
  return (
    <div className="sticky bottom-0 -mx-2 flex flex-wrap items-center gap-4 border-t border-[var(--color-border)] bg-[var(--color-surface)]/90 px-2 py-3 backdrop-blur">
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="cursor-pointer rounded border border-[var(--color-border)] px-3 py-2 text-sm hover:border-[var(--color-accent)]/50"
        >
          + Add entry
        </button>
      )}
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="cursor-pointer rounded bg-[var(--color-accent)] px-4 py-2 font-semibold text-[var(--color-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? "Saving..." : saveLabel}
      </button>
      {dirty && (
        <span className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
          <span
            aria-hidden="true"
            className="inline-block h-2 w-2 rounded-full bg-[var(--color-accent)]"
          />
          Unsaved changes
        </span>
      )}
      {removedLabel !== null && onUndo && (
        <span className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
          Deleted {removedLabel.trim() || "(untitled)"}.
          <button
            type="button"
            onClick={onUndo}
            className="cursor-pointer rounded border border-[var(--color-border)] px-2 py-0.5 hover:border-[var(--color-accent)]/50"
          >
            Undo
          </button>
        </span>
      )}
      <span role="status" className="text-sm text-[var(--color-text-secondary)]">
        {message}
      </span>
      {savedOk && (
        <a
          href={viewHref}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-[var(--color-accent)] underline-offset-2 hover:underline"
        >
          View on site ↗
        </a>
      )}
    </div>
  );
}
