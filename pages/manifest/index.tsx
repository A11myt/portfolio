import fs from "fs";
import path from "path";
import { GetStaticProps } from "next";
import Link from "next/link";
import Seo from "@/src/components/Seo";
import LegalLinks from "@/src/components/Legal/LegalLinks";
import { useLanguage } from "@/src/context/LanguageContext";
import { getOwnerName } from "@/src/lib/content";
import ReactMarkdown from "react-markdown";
import { Components } from "react-markdown";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

const components: Components = {
  h1: ({ children }) => (
    <h1 className="text-4xl font-black mb-2 text-[var(--color-text-primary)]">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-2xl font-bold mt-14 mb-4 text-[var(--color-accent)]">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-lg font-semibold mt-8 mb-2 text-[var(--color-text-primary)]">{children}</h3>
  ),
  p: ({ children }) => (
    <p className="text-[var(--color-text-secondary)] leading-relaxed mb-4">{children}</p>
  ),
  em: ({ children }) => (
    <em className="text-[var(--color-text-em)] not-italic">{children}</em>
  ),
  strong: ({ children }) => (
    <strong className="text-[var(--color-text-primary)] font-semibold">{children}</strong>
  ),
  hr: () => (
    <hr className="border-[var(--color-border)] my-10" />
  ),
  ul: ({ children }) => (
    <ul className="mb-4 space-y-2 pl-1">{children}</ul>
  ),
  li: ({ children }) => (
    <li className="flex items-start gap-3 text-[var(--color-text-secondary)] leading-relaxed">
      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-accent)]" />
      <span>{children}</span>
    </li>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-[var(--color-accent)] pl-4 my-6 text-[var(--color-text-quote)] italic">
      {children}
    </blockquote>
  ),
  code: ({ children }) => (
    <code className="bg-[var(--color-code-bg)] text-[var(--color-accent)] px-1.5 py-0.5 rounded text-sm font-mono">
      {children}
    </code>
  ),
};

type ManifestProps = { content: string; ownerName: string };

export default function Manifest({ content, ownerName }: ManifestProps) {
  const { language } = useLanguage();
  return (
    <div className="bg-grid overflow-auto w-full min-h-screen">
      <Seo
        title={`Manifest – ${ownerName}`}
        description="Das Arch Ricing Manifest – Klarheit durch Kontrolle"
        path="/manifest"
      />

      <main className="mx-auto max-w-4xl px-6 py-16 md:px-12 md:py-24 font-sans text-[var(--color-text-primary)]">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-[var(--color-text-tertiary)] hover:text-[var(--color-accent)] transition-colors duration-200 mb-12"
        >
          <FontAwesomeIcon icon={faArrowLeft} className="h-3" />
          Zurück
        </Link>

        <article>
          <ReactMarkdown components={components}>{content}</ReactMarkdown>
        </article>

        <footer className="mt-16 pt-6 border-t border-[var(--color-border)] flex flex-col gap-2 text-xs text-[var(--color-text-tertiary)]">
          <LegalLinks lang={language} />
          <span>© {new Date().getFullYear()} {ownerName}. All Rights Reserved.</span>
        </footer>
      </main>
    </div>
  );
}

export const getStaticProps: GetStaticProps<ManifestProps> = async () => {
  const filePath = path.join(process.cwd(), "data", "arch_ricing_manifest_v2.md");
  const content = fs.readFileSync(filePath, "utf-8");
  return {
    props: { content, ownerName: await getOwnerName() },
    // Profile saves revalidate on demand; this is only the safety net.
    revalidate: 3600,
  };
};
