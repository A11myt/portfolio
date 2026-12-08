import { useCallback, useEffect, useMemo, useState } from "react";
import type { FieldErrors } from "@/src/lib/contentRules";
import type { LoadState } from "./useAdminCollection";
import { saveErrorMessage } from "./saveErrorMessage";

const SAVED = "Saved.";

/**
 * Counterpart of `useAdminCollection` for content that is a single object
 * (the Profile): loads it, tracks unsaved changes, validates with the shared
 * content rules (errors show once a field was left or a save was tried) and
 * `PUT`s the whole object back.
 */
export function useAdminDocument<T>({
  endpoint,
  validate,
  normalize,
}: {
  endpoint: string;
  validate: (value: T) => FieldErrors;
  /** Same normalization the API applies, so the form shows what is stored. */
  normalize: (value: T) => T;
}) {
  const [value, setValue] = useState<T | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState("null");
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(endpoint)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as T;
        if (!data || typeof data !== "object") throw new Error("Unexpected response");
        if (cancelled) return;
        setValue(data);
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

  const currentSnapshot = useMemo(() => JSON.stringify(value), [value]);
  const dirty = loadState === "ready" && currentSnapshot !== savedSnapshot;
  const errors = useMemo(
    () => (value ? validate(value) : {}),
    [value, validate],
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = useCallback((next: (prev: T) => T) => {
    setSavedOk(false);
    setMessage((m) => (m === SAVED ? null : m));
    setValue((prev) => (prev === null ? prev : next(prev)));
  }, []);

  const touch = useCallback((field: string) => {
    setTouched((prev) => (prev.has(field) ? prev : new Set(prev).add(field)));
  }, []);

  const errorFor = (field: string): string | undefined =>
    showAll || touched.has(field) ? errors[field] : undefined;

  const save = async () => {
    if (value === null) return;
    const errorCount = Object.keys(errors).length;
    if (errorCount > 0) {
      setShowAll(true);
      setSavedOk(false);
      setMessage(
        `Fix ${errorCount} ${errorCount === 1 ? "field" : "fields"} before saving.`,
      );
      return;
    }
    setSaving(true);
    setMessage(null);
    const sent = value;
    const sentSnapshot = currentSnapshot;
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: sentSnapshot,
      });
      if (!res.ok) {
        setSavedOk(false);
        setMessage(await saveErrorMessage(res, { single: true }));
        return;
      }
      const stored = normalize(sent);
      // Keep newer edits made while the request was in flight (still dirty).
      setValue((prev) => (JSON.stringify(prev) === sentSnapshot ? stored : prev));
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
    value,
    loadState,
    dirty,
    saving,
    message,
    savedOk,
    update,
    touch,
    errorFor,
    save,
  };
}
