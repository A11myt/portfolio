import { useCallback, useEffect, useMemo, useState } from "react";
import type { FieldErrors } from "@/src/lib/contentRules";
import { useEntryErrors } from "./useEntryErrors";
import { saveErrorMessage } from "./saveErrorMessage";

export type LoadState = "loading" | "ready" | "error";

const SAVED = "Saved.";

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
  const [items, setItems] = useState<T[]>([]);
  const [savedSnapshot, setSavedSnapshot] = useState("[]");
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);
  const entryErrors = useEntryErrors(items, validate);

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
        setItems(data);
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

  const update = useCallback(
    (index: number, patch: Partial<T>) => {
      markEdited();
      setItems((prev) =>
        prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
      );
    },
    [markEdited],
  );

  const add = useCallback(
    (blank: T) => {
      markEdited();
      setItems((prev) => [...prev, blank]);
    },
    [markEdited],
  );

  const { resetTouched } = entryErrors;
  const remove = useCallback(
    (index: number) => {
      markEdited();
      setItems((prev) => prev.filter((_, i) => i !== index));
      resetTouched();
    },
    [markEdited, resetTouched],
  );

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
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(items),
      });
      if (!res.ok) {
        setSavedOk(false);
        setMessage(await saveErrorMessage(res));
        return;
      }
      const stored = normalize(items);
      setItems(stored);
      setSavedSnapshot(JSON.stringify(stored));
      setSavedOk(true);
      setMessage(SAVED);
    } catch {
      setSavedOk(false);
      setMessage("Not saved: network error. Your edits are still here.");
    } finally {
      setSaving(false);
    }
  };

  return {
    items,
    loadState,
    dirty,
    saving,
    message,
    savedOk,
    update,
    add,
    remove,
    save,
    errorFor: entryErrors.errorFor,
    touch: entryErrors.touch,
  };
}
