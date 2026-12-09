import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FieldErrors } from "@/src/lib/contentRules";
import { useEntryErrors } from "./useEntryErrors";
import { saveErrorMessage } from "./saveErrorMessage";

export type LoadState = "loading" | "ready" | "error";

const SAVED = "Saved.";

type Row<T> = { id: number; item: T };

/**
 * State + save logic shared by the admin list editors (Experience, Projects):
 * loads the whole array, tracks unsaved changes against the last saved
 * snapshot, validates with the shared content rules and `PUT`s the whole
 * array back (the API's whole-array-replace contract).
 */
export function useAdminCollection<T>({
  endpoint,
  validate,
  normalize,
}: {
  endpoint: string;
  validate: (item: T) => FieldErrors;
  /** Same normalization the API applies, so the form shows what is stored. */
  normalize: (items: T[]) => T[];
}) {
  // Each entry carries a stable id so React keys, "touched" state and
  // collapsed/expanded cards follow the entry when it moves.
  const [rows, setRows] = useState<Row<T>[]>([]);
  const nextId = useRef(0);
  const [savedSnapshot, setSavedSnapshot] = useState("[]");
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);
  const [lastRemoved, setLastRemoved] = useState<{
    row: Row<T>;
    index: number;
  } | null>(null);

  const items = useMemo(() => rows.map((r) => r.item), [rows]);
  const ids = useMemo(() => rows.map((r) => r.id), [rows]);
  const entryErrors = useEntryErrors(items, ids, validate);

  // Any edit after a successful save makes "Saved." + the view link stale.
  const markEdited = useCallback(() => {
    setSavedOk(false);
    setMessage((m) => (m === SAVED ? null : m));
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(endpoint)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as T[];
        if (!Array.isArray(data)) throw new Error("Unexpected response");
        if (cancelled) return;
        setRows(data.map((item) => ({ id: nextId.current++, item })));
        setSavedSnapshot(JSON.stringify(data));
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  const currentSnapshot = useMemo(() => JSON.stringify(items), [items]);
  const dirty = loadState === "ready" && currentSnapshot !== savedSnapshot;

  // Closing the tab, reloading or leaving for another site while edits are
  // pending asks first. In-app links ask via AdminLayout's `dirty` prop.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Legacy browsers only show the prompt if returnValue is set.
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (index: number, patch: Partial<T>) => {
    markEdited();
    setRows((prev) =>
      prev.map((row, i) =>
        i === index ? { ...row, item: { ...row.item, ...patch } } : row,
      ),
    );
  };

  const add = (blank: T) => {
    markEdited();
    setRows((prev) => [...prev, { id: nextId.current++, item: blank }]);
  };

  /** Swaps an entry with its neighbour; out-of-range moves are ignored. */
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    markEdited();
    setRows((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const remove = (index: number) => {
    const row = rows[index];
    if (!row) return;
    markEdited();
    setLastRemoved({ row, index });
    setRows((prev) => prev.filter((r) => r.id !== row.id));
  };

  /** Puts the last deleted entry back where it was. */
  const undoRemove = () => {
    if (!lastRemoved) return;
    const { row, index } = lastRemoved;
    markEdited();
    setLastRemoved(null);
    setRows((prev) => {
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, row);
      return next;
    });
  };

  const save = async () => {
    const { errorCount, revealAll } = entryErrors;
    if (errorCount > 0) {
      revealAll();
      setSavedOk(false);
      setMessage(
        `Fix ${errorCount} ${errorCount === 1 ? "field" : "fields"} before saving.`,
      );
      return;
    }
    setSaving(true);
    setMessage(null);
    const sent = items;
    const sentSnapshot = currentSnapshot;
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: sentSnapshot,
      });
      if (!res.ok) {
        setSavedOk(false);
        setMessage(await saveErrorMessage(res));
        return;
      }
      const stored = normalize(sent);
      // Show the trimmed values - unless the user kept editing while the
      // request was in flight; then keep their newer edits (still dirty).
      setRows((prev) =>
        JSON.stringify(prev.map((r) => r.item)) === sentSnapshot
          ? prev.map((row, i) => ({ ...row, item: stored[i] }))
          : prev,
      );
      setSavedSnapshot(JSON.stringify(stored));
      setLastRemoved(null);
      setSavedOk(true);
      setMessage(SAVED);
    } catch {
      setSavedOk(false);
      setMessage("Not saved: network error. Your edits are still here.");
    } finally {
      setSaving(false);
    }
  };

  /**
   * Removes one entry and saves the list right away (used after the entry
   * was copied into another list). Only meant for a list without unsaved
   * edits, so nothing else gets saved along with it. Returns an error
   * message, or null on success.
   */
  const removeAndSave = async (
    index: number,
    successMessage: string,
  ): Promise<string | null> => {
    const row = rows[index];
    if (!row) return "Entry not found.";
    if (dirty) return "Save or undo your changes first.";
    const remaining = rows.filter((r) => r.id !== row.id);
    const body = JSON.stringify(remaining.map((r) => r.item));
    setSaving(true);
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (!res.ok) return await saveErrorMessage(res);
      setRows(remaining);
      setSavedSnapshot(body);
      setLastRemoved(null);
      setSavedOk(true);
      setMessage(successMessage);
      return null;
    } catch {
      return "Network error.";
    } finally {
      setSaving(false);
    }
  };

  return {
    items,
    ids,
    loadState,
    dirty,
    saving,
    message,
    savedOk,
    update,
    add,
    remove,
    move,
    undoRemove,
    lastRemoved: lastRemoved ? lastRemoved.row.item : null,
    save,
    removeAndSave,
    errorFor: entryErrors.errorFor,
    visibleErrorCount: entryErrors.visibleErrorCount,
    touch: entryErrors.touch,
  };
}
