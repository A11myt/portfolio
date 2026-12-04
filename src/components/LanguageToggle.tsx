import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLanguage } from "@fortawesome/free-solid-svg-icons";
import { useLanguage } from "@/src/context/LanguageContext";

/** Keyboard-accessible DE/EN switch (sits next to `ThemeToggle`). */
export default function LanguageToggle() {
  const { language, toggleLanguage } = useLanguage();
  // Labelled in the language it switches *to*, so the target reader finds it.
  const label = language === "de" ? "Switch to English" : "Auf Deutsch umschalten";

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={toggleLanguage}
      className="cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
    >
      <FontAwesomeIcon icon={faLanguage} className="h-10" aria-hidden="true" />
    </button>
  );
}
