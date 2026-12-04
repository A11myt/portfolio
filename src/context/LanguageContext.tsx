import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { useRouter } from "next/router";
import { Language } from "@/src/types/Types";

const STORAGE_KEY = "language";
const DEFAULT_LANGUAGE: Language = "de";

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
};

const LanguageContext = createContext<LanguageContextValue | undefined>(
  undefined,
);

function isLanguage(value: unknown): value is Language {
  return value === "de" || value === "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANGUAGE);

  // ?lang= wins on first load and re-syncs storage; otherwise fall back to
  // whatever the visitor picked last time.
  useEffect(() => {
    const queryLang = router.query.lang;
    if (isLanguage(queryLang)) {
      // Syncing from external sources (URL / localStorage) that don't exist
      // during SSR, so this can't be lazy initial state.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLanguageState(queryLang);
      try {
        window.localStorage.setItem(STORAGE_KEY, queryLang);
      } catch {}
      return;
    }

    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (isLanguage(stored)) {
        setLanguageState(stored);
      }
    } catch {}
  }, [router.query.lang]);

  // Keep <html lang> in sync so screen readers and search engines get the
  // right language (_document.tsx can only render a static default).
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (next: Language) => {
    setLanguageState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  };

  const toggleLanguage = () => setLanguage(language === "de" ? "en" : "de");

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}
