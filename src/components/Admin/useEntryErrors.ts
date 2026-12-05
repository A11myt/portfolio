import { useCallback, useMemo, useState } from "react";
import type { FieldErrors } from "@/src/lib/contentRules";

/**
 * Live field errors for a list of admin entries. Errors stay hidden until the
 * field was left once (`touch`) or a save was attempted (`revealAll`), so a
 * fresh "+ Add entry" card doesn't start out covered in red.
 *
 * `ids` are stable per-entry keys (see useAdminCollection), so "touched"
 * follows an entry when it is moved or another entry is deleted.
 */
export function useEntryErrors<T>(
  items: T[],
  ids: number[],
  validate: (item: T) => FieldErrors,
) {
  const errors = useMemo(() => items.map(validate), [items, validate]);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [showAll, setShowAll] = useState(false);

  const errorCount = errors.reduce(
    (sum, entry) => sum + Object.keys(entry).length,
    0,
  );

  const isVisible = (index: number, field: string) =>
    showAll || touched.has(`${ids[index]}:${field}`);

  const errorFor = (index: number, field: string): string | undefined =>
    isVisible(index, field) ? errors[index]?.[field] : undefined;

  /** Number of errors currently shown for one entry (for collapsed cards). */
  const visibleErrorCount = (index: number) =>
    Object.keys(errors[index] ?? {}).filter((field) => isVisible(index, field))
      .length;

  const touch = useCallback(
    (index: number, field: string) => {
      const key = `${ids[index]}:${field}`;
      setTouched((prev) => {
        if (prev.has(key)) return prev;
        const next = new Set(prev);
        next.add(key);
        return next;
      });
    },
    [ids],
  );

  const revealAll = useCallback(() => {
    setShowAll(true);
    // Wait for the error markup (and force-opened cards) to render, then
    // jump to the first bad field.
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.focus();
    });
  }, []);

  return { errorFor, visibleErrorCount, touch, revealAll, errorCount };
}
