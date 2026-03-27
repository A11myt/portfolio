import fs from "fs";
import path from "path";
import { GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { Components } from "react-markdown";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

const components: Components = {
  h1: ({ children }) => (
    <h1 className="text-4xl font-black mb-2 text-[#e1e4eb]">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-2xl font-bold mt-14 mb-4 text-[#ffa001]">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-lg font-semibold mt-8 mb-2 text-[#e1e4eb]">{children}</h3>
  ),
  p: ({ children }) => (
    <p className="text-[#a0a8b8] leading-relaxed mb-4">{children}</p>
  ),
  em: ({ children }) => (
    <em className="text-[#c0c8d8] not-italic">{children}</em>
  ),
  strong: ({ children }) => (
    <strong className="text-[#e1e4eb] font-semibold">{children}</strong>
  ),
  hr: () => (
    <hr className="border-[#2a3040] my-10" />
  ),
  ul: ({ children }) => (
    <ul className="mb-4 space-y-2 pl-1">{children}</ul>
  ),
  li: ({ children }) => (
    <li className="flex items-start gap-3 text-[#a0a8b8] leading-relaxed">
      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ffa001]" />
      <span>{children}</span>
    </li>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-[#ffa001] pl-4 my-6 text-[#7a8494] italic">
      {children}
    </blockquote>
  ),
  code: ({ children }) => (
    <code className="bg-[#1a1f26] text-[#ffa001] px-1.5 py-0.5 rounded text-sm font-mono">
      {children}
    </code>
  ),
};

export default function Manifest({ content }: { content: string }) {
  return (
    <div className="bg-grid overflow-auto w-full min-h-screen">
      <Head>
        <title>Manifest – Jason Johnson</title>
        <meta name="description" content="Das Arch Ricing Manifest – Klarheit durch Kontrolle" />
      </Head>

      <main className="mx-auto max-w-4xl px-6 py-16 md:px-12 md:py-24 font-sans text-[#e1e4eb]">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-[#444955] hover:text-[#ffa001] transition-colors duration-200 mb-12"
        >
          <FontAwesomeIcon icon={faArrowLeft} className="h-3" />
          Zurück
        </Link>

        <article>
          <ReactMarkdown components={components}>{content}</ReactMarkdown>
        </article>

        <footer className="mt-16 pt-6 border-t border-[#2a3040] text-xs text-[#444955]">
          © {new Date().getFullYear()} Jason Johnson. All Rights Reserved.
        </footer>
      </main>
    </div>
  );
}

export const getStaticProps: GetStaticProps = async () => {
  const filePath = path.join(process.cwd(), "data", "arch_ricing_manifest_v2.md");
  const content = fs.readFileSync(filePath, "utf-8");
  return { props: { content } };
};
