import { useCallback, useMemo, useState } from "react";
import type { FieldErrors } from "@/src/lib/contentRules";

/**
 * Live field errors for a list of admin entries. Errors stay hidden until the
 * field was left once (`touch`) or a save was attempted (`revealAll`), so a
 * fresh "+ Add entry" card doesn't start out covered in red.
 */
export function useEntryErrors<T>(
  items: T[],
  validate: (item: T) => FieldErrors,
) {
  const errors = useMemo(() => items.map(validate), [items, validate]);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [showAll, setShowAll] = useState(false);

  const errorCount = errors.reduce(
    (sum, entry) => sum + Object.keys(entry).length,
    0,
  );

  const errorFor = (index: number, field: string): string | undefined =>
    showAll || touched.has(`${index}:${field}`)
      ? errors[index]?.[field]
      : undefined;

  const touch = useCallback((index: number, field: string) => {
    setTouched((prev) => {
      const key = `${index}:${field}`;
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  /** Entry indices shift on delete, so forget which fields were touched. */
  const resetTouched = useCallback(() => setTouched(new Set()), []);

  const revealAll = useCallback(() => {
    setShowAll(true);
    // Wait for the error markup to render, then jump to the first bad field.
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.focus();
    });
  }, []);

  return { errorFor, touch, resetTouched, revealAll, errorCount };
}
