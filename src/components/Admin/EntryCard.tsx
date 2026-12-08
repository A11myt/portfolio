import { ReactNode, useCallback, useRef, useState } from "react";

export const iconButton =
  "cursor-pointer rounded border border-[var(--color-border)] px-2 py-0.5 text-sm hover:border-[var(--color-accent)]/50 disabled:cursor-not-allowed disabled:opacity-40";

/**
 * One entry of an admin list editor: a header with expand/collapse, a short
 * summary (visible while collapsed), move up/down and delete, plus the form
 * fields as children. Cards with visible errors are forced open so the
 * "jump to first error" focus always finds its field.
 */
export default function EntryCard({
  bodyId,
  index,
  total,
  title,
  subtitle,
  errorCount,
  open,
  onToggle,
  onMove,
  onDelete,
  actions,
  children,
}: {
  bodyId: string;
  index: number;
  total: number;
  title: string;
  subtitle?: string;
  errorCount: number;
  open: boolean;
  onToggle: () => void;
  onMove: (delta: -1 | 1) => void;
  onDelete: () => void;
  /** Extra header buttons before "Delete" (e.g. "Move to Education"). */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const expanded = open || errorCount > 0;
  const name = title.trim() || "(untitled)";
  const upRef = useRef<HTMLButtonElement>(null);
  const downRef = useRef<HTMLButtonElement>(null);

  // Moving to the first/last position disables the button that was just
  // pressed, which would drop keyboard focus to <body>; hand it to the other
  // arrow instead (the card itself keeps its DOM node thanks to stable keys).
  const handleMove = (delta: -1 | 1) => {
    onMove(delta);
    const target = index + delta;
    const fallback =
      delta === -1 && target === 0
        ? downRef
        : delta === 1 && target === total - 1
          ? upRef
          : null;
    if (fallback) requestAnimationFrame(() => fallback.current?.focus());
  };

  return (
    <div className="flex flex-col gap-3 rounded border border-[var(--color-border)] bg-[var(--color-surface)]/50 p-4">
      {/* On phones the title gets its own row, the buttons wrap below. */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={bodyId}
          className="flex min-w-0 flex-1 basis-full cursor-pointer items-baseline sm:basis-0 gap-2 rounded text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
        >
          <span aria-hidden="true" className="w-3 text-[var(--color-text-secondary)]">
            {expanded ? "▾" : "▸"}
          </span>
          <span className="text-sm text-[var(--color-text-secondary)]">
            Entry {index + 1}
          </span>
          <span className="truncate font-semibold">{name}</span>
          {subtitle && (
            <span className="shrink-0 text-sm text-[var(--color-text-secondary)]">
              {subtitle}
            </span>
          )}
        </button>
        {errorCount > 0 && (
          <span className="shrink-0 text-xs text-[var(--color-danger)]">
            {errorCount} {errorCount === 1 ? "error" : "errors"}
          </span>
        )}
        <button
          type="button"
          ref={upRef}
          onClick={() => handleMove(-1)}
          disabled={index === 0}
          aria-label={`Move ${name} up`}
          className={iconButton}
        >
          ↑
        </button>
        <button
          type="button"
          ref={downRef}
          onClick={() => handleMove(1)}
          disabled={index === total - 1}
          aria-label={`Move ${name} down`}
          className={iconButton}
        >
          ↓
        </button>
        {actions}
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${name}`}
          className="cursor-pointer px-1 text-sm text-[var(--color-danger)] hover:underline"
        >
          Delete
        </button>
      </div>
      {expanded && (
        <div id={bodyId} className="flex flex-col gap-1">
          {children}
        </div>
      )}
    </div>
  );
}

/** Which cards (by stable entry id) the user collapsed. Default: all open. */
export function useCollapsed() {
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());
  const isOpen = (id: number) => !collapsed.has(id);
  const toggle = useCallback((id: number) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);
  const collapseAll = useCallback((ids: number[]) => setCollapsed(new Set(ids)), []);
  const expandAll = useCallback(() => setCollapsed(new Set()), []);
  return { isOpen, toggle, collapseAll, expandAll };
}

/** "Collapse all / Expand all" above a list editor. */
export function CollapseControls({
  onCollapseAll,
  onExpandAll,
}: {
  onCollapseAll: () => void;
  onExpandAll: () => void;
}) {
  return (
    <div className="flex gap-2 text-sm">
      <button type="button" onClick={onCollapseAll} className={iconButton}>
        Collapse all
      </button>
      <button type="button" onClick={onExpandAll} className={iconButton}>
        Expand all
      </button>
    </div>
  );
}
