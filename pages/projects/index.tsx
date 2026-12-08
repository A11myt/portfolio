import { GithubProject } from '@/src/types/Types';
import { useState, useMemo } from 'react';
import { GetStaticProps } from 'next';
import Link from 'next/link';
import { DateConverter } from '@/src/utils/DateConverter';
import { sortProjectsByYear } from '@/src/utils/projectYear';
import { faArrowLeft, faArrowDownWideShort, faArrowUpWideShort } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import ThemeToggle from '@/src/components/ThemeToggle';
import LanguageToggle from '@/src/components/LanguageToggle';
import { useLanguage } from '@/src/context/LanguageContext';
import { getOwnerName, getProjects } from '@/src/lib/content';
import Seo from '@/src/components/Seo';
import LegalLinks from '@/src/components/Legal/LegalLinks';

type IndexProps = {
  projects: GithubProject[];
  ownerName: string;
};

export default function Index({ projects: repos, ownerName }: IndexProps) {
  const { language } = useLanguage();
  const labels = language == 'de' ? labelStore.de : labelStore.en;

  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const sortedRepos = useMemo(
    () => sortProjectsByYear(repos, sortOrder),
    [repos, sortOrder],
  );

  const toggleSortOrder = () => {
    setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
  };
  //add backdrop-blur but hold the splitting line
  return (
    <div className={`bg-grid `} style={{ width: '100%', height: '100vh' }}>
      <Seo
        title={`All Projects - ${ownerName}`}
        description={`This page shows all the projects that ${ownerName} has worked on.`}
        path="/projects"
      />
      <div>
        <div className="mx-auto w-full min-h-screen max-w-screen-xl px-6 py-12 font-sans md:px-12 md:py-20 lg:px-24 lg:py-0 text-[var(--color-text-primary)]">
          <div className="flex flex-col pt-2 space-y-6">
            <Link href={`/?lang=${language}`}>
              <FontAwesomeIcon icon={faArrowLeft} className="group w-5 hover" />
              {labels[0]} {ownerName}
            </Link>
            <h2 className="text-5xl h-auto font-extrabold leading-4">{labels[1]}</h2>
            <div className="overflow-x-auto pt-6 w-full">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="font-bold text-left border-b border-[var(--color-text-primary)] backdrop-blur bg-[var(--color-surface)]/50">
                    <th
                      scope="col"
                      className="px-3 py-4"
                      aria-sort={sortOrder === 'asc' ? 'ascending' : 'descending'}
                    >
                      <button
                        type="button"
                        onClick={toggleSortOrder}
                        className="flex items-center gap-2 font-bold cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
                      >
                        {labels[2]}
                        <FontAwesomeIcon
                          icon={sortOrder == 'asc' ? faArrowUpWideShort : faArrowDownWideShort}
                          aria-hidden="true"
                        />
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-4">{labels[3]}</th>
                    <th scope="col" className="px-3 py-4">{labels[4]}</th>
                    <th scope="col" className="px-3 py-4">{labels[5]}</th>
                    <th scope="col" className="px-3 py-4">{labels[6]}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedRepos.map((repo, i) => (
                    <tr
                      key={i}
                      className="border-b border-[var(--color-text-primary)]/20 even:bg-[var(--color-surface)]/50 odd:bg-[var(--color-text-primary)]/5 "
                    >
                      <td className="px-4 py-4">{DateConverter(language, repo.Year)}</td>
                      <td className="px-4 py-2">{repo.Name}</td>
                      <td className="px-4 py-2">{repo.MadeAt}</td>
                      <td className="px-4 py-2">{repo.BuiltWith.join(', ')}</td>
                      <td className="px-4 py-2">
                        <a
                          href={repo.Link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--color-accent)] hover:underline"
                        >
                          {repo.Link}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="pb-12">
              <LegalLinks lang={language} />
            </footer>
            <div className="z-10 fixed right-4 top-4 flex items-center gap-4">
              <ThemeToggle />
              <LanguageToggle />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const labelStore = {
  de: [
    'Zurück zu',
    'Alle Projekte',
    'Jahr',
    'Projekt',
    'Gemacht bei',
    'Gebaut mit',
    'Link',
  ],
  en: ['Back to', 'All Projects', 'Year', 'Project', 'Made at', 'Built with', 'Link'],
};

export const getStaticProps: GetStaticProps<IndexProps> = async () => {
  const [projects, ownerName] = await Promise.all([getProjects(), getOwnerName()]);
  return {
    props: { projects, ownerName },
    // Safety-net fallback; admin saves trigger on-demand revalidation instead.
    revalidate: 3600,
  };
};
