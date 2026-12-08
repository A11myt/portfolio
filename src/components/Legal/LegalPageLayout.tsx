import { ReactNode } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import ThemeToggle from "@/src/components/ThemeToggle";
import LanguageToggle from "@/src/components/LanguageToggle";
import LegalLinks from "@/src/components/Legal/LegalLinks";
import { useLanguage } from "@/src/context/LanguageContext";

const labelStore = {
  de: ["Zurück"],
  en: ["Back"],
};

/** Shared chrome for /impressum and /privacy: back link, toggles, footer. */
export default function LegalPageLayout({
  title,
  ownerName,
  children,
}: {
  title: string;
  /** From the profile (getStaticProps), shown in the footer. */
  ownerName: string;
  children: ReactNode;
}) {
  const { language } = useLanguage();
  const labels = labelStore[language];

  return (
    <div className="bg-grid overflow-auto w-full min-h-screen">
      <main className="mx-auto max-w-4xl px-6 py-16 md:px-12 md:py-24 font-sans text-[var(--color-text-primary)]">
        <Link
          href={`/?lang=${language}`}
          className="inline-flex items-center gap-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-accent)] transition-colors duration-200 mb-12"
        >
          <FontAwesomeIcon icon={faArrowLeft} className="h-3" />
          {labels[0]}
        </Link>

        <article className="flex flex-col gap-4 leading-relaxed text-[var(--color-text-secondary)] [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-10 [&_h2]:text-[var(--color-accent)] [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mt-6 [&_h3]:text-[var(--color-text-primary)] [&_a]:underline [&_a:hover]:text-[var(--color-accent)]">
          <h1 className="text-4xl font-black mb-2 text-[var(--color-text-primary)]">
            {title}
          </h1>
          {children}
        </article>

        <footer className="mt-16 pt-6 border-t border-[var(--color-border)] flex flex-col gap-2 text-xs text-[var(--color-text-secondary)]">
          <LegalLinks lang={language} />
          <span>© {new Date().getFullYear()} {ownerName}. All Rights Reserved.</span>
        </footer>

        <div className="z-10 fixed right-4 top-4 flex items-center gap-4">
          <ThemeToggle />
          <LanguageToggle />
        </div>
      </main>
    </div>
  );
}
