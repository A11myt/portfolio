import Link from "next/link";
import { Language } from "@/src/types/Types";

const labelStore = {
  de: ["Impressum", "Datenschutz"],
  en: ["Legal Notice", "Privacy Policy"],
};

/** Footer links to /impressum and /privacy, shown on every public page. */
export default function LegalLinks({
  lang,
  className = "",
}: {
  lang: Language;
  className?: string;
}) {
  const labels = labelStore[lang];
  const linkClass =
    "text-[var(--color-text-secondary)] hover:text-[var(--color-accent)] hover:underline transition-colors duration-200";

  return (
    <nav aria-label={lang === "de" ? "Rechtliches" : "Legal"} className={className}>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <li>
          <Link href="/impressum" className={linkClass}>
            {labels[0]}
          </Link>
        </li>
        <li>
          <Link href="/privacy" className={linkClass}>
            {labels[1]}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
