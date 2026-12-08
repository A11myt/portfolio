import { GetStaticProps } from 'next';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faPrint } from '@fortawesome/free-solid-svg-icons';
import Seo from '@/src/components/Seo';
import ThemeToggle from '@/src/components/ThemeToggle';
import LanguageToggle from '@/src/components/LanguageToggle';
import LegalLinks from '@/src/components/Legal/LegalLinks';
import { useLanguage } from '@/src/context/LanguageContext';
import { getEducation, getExperience, getProfile, getProjects } from '@/src/lib/content';
import { getContactConfig } from '@/src/lib/contactConfig';
import { collectSkills, cvProjects, displayUrl } from '@/src/lib/cv';
import { aboutParagraphs, SOCIAL_LABELS } from '@/src/lib/profile';
import { CV_PATH } from '@/src/lib/publicPages';
import { SITE_URL } from '@/src/lib/seo';
import { DateConverter } from '@/src/utils/DateConverter';
import type { Education, GithubProject, Job, Profile } from '@/src/types/Types';

type CvProps = {
  profile: Profile;
  jobs: Job[];
  projects: GithubProject[];
  education: Education[];
  /** CONTACT_PUBLIC_EMAIL, if set (same address as the homepage mailto). */
  email: string | null;
};

const labelStore = {
  de: {
    title: 'Lebenslauf',
    back: 'Zurück',
    print: 'Drucken / als PDF speichern',
    profile: 'Profil',
    experience: 'Berufserfahrung',
    education: 'Ausbildung',
    certificate: 'Zeugnis',
    projects: 'Ausgewählte Projekte',
    skills: 'Kenntnisse',
    languages: 'Sprachen',
    contact: 'Kontakt',
    reference: 'Arbeitszeugnis',
    madeAt: 'bei',
  },
  en: {
    title: 'Curriculum Vitae',
    back: 'Back',
    print: 'Print / save as PDF',
    profile: 'Profile',
    experience: 'Experience',
    education: 'Education',
    certificate: 'Certificate',
    projects: 'Selected projects',
    skills: 'Skills',
    languages: 'Languages',
    contact: 'Contact',
    reference: 'Reference letter',
    madeAt: 'at',
  },
};

/**
 * Printable CV built from the same content as the homepage (profile,
 * experience, front-page projects). On screen it is a sheet with a toolbar;
 * the print styles in globals.css switch to the light palette and A4.
 */
export default function Cv({ profile, jobs, projects, education, email }: CvProps) {
  const { language } = useLanguage();
  const labels = labelStore[language];
  const skills = collectSkills(jobs, projects);
  const site = displayUrl(SITE_URL);
  const languages = profile.Languages ?? [];
  const educationFirst = profile.EducationFirst === true;

  const experienceBlock = jobs.length > 0 && (
    <CvSection title={labels.experience}>
      <ul className="flex flex-col gap-5">
        {jobs.map((job, i) => (
          <li key={i} className="break-inside-avoid">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="font-bold">{job.Company}</h3>
              <span className="text-sm text-[var(--color-text-secondary)]">{job.Belonging}</span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {job.Description[language]}
            </p>
            <TechLine items={job.Stack} />
            {job.EmployeeReferences && (
              <a
                href={job.EmployeeReferences}
                className="mt-1 inline-block text-xs text-[var(--color-accent)] hover:underline print:hidden"
              >
                {labels.reference} (PDF)
              </a>
            )}
          </li>
        ))}
      </ul>
    </CvSection>
  );

  const educationBlock = education.length > 0 && (
    <CvSection title={labels.education}>
      <ul className="flex flex-col gap-5">
        {education.map((entry, i) => (
          <li key={i} className="break-inside-avoid">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="font-bold">{entry.Degree[language]}</h3>
              <span className="text-sm text-[var(--color-text-secondary)]">{entry.Period}</span>
            </div>
            <p className="text-sm text-[var(--color-text-secondary)]">
              {[entry.Institution, entry.Location].filter(Boolean).join(', ')}
            </p>
            {entry.Description[language] && (
              <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                {entry.Description[language]}
              </p>
            )}
            {entry.Certificate && (
              <a
                href={entry.Certificate}
                className="mt-1 inline-block text-xs text-[var(--color-accent)] hover:underline print:hidden"
              >
                {labels.certificate} (PDF)
              </a>
            )}
          </li>
        ))}
      </ul>
    </CvSection>
  );

  return (
    <div className="min-h-screen w-full px-4 py-8 md:py-12 font-sans text-[var(--color-text-primary)] print:p-0">
      <Seo
        title={`${labels.title} – ${profile.Name}`}
        description={`${labels.title}: ${profile.Name}, ${profile.Title[language]}`}
        path={CV_PATH}
        noindex
      />

      <div className="print:hidden mx-auto mb-6 flex max-w-[210mm] flex-wrap items-center justify-between gap-4">
        <Link
          href={`/?lang=${language}`}
          className="inline-flex items-center gap-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-accent)]"
        >
          <FontAwesomeIcon icon={faArrowLeft} className="h-3" aria-hidden="true" />
          {labels.back}
        </Link>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-2 rounded border border-[var(--color-accent)] px-3 py-2 text-sm font-bold text-[var(--color-accent)] hover:bg-[var(--color-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
          >
            <FontAwesomeIcon icon={faPrint} className="h-4" aria-hidden="true" />
            {labels.print}
          </button>
          <ThemeToggle />
          <LanguageToggle />
        </div>
      </div>

      <main className="cv-sheet mx-auto max-w-[210mm] rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-8 py-10 shadow-lg md:px-14 md:py-14 print:max-w-none print:rounded-none print:border-0 print:bg-transparent print:p-0 print:shadow-none">
        <header className="mb-8 border-b-2 border-[var(--color-accent)] pb-6">
          <h1 className="text-4xl font-black">{profile.Name}</h1>
          <p className="mt-1 text-lg font-bold text-[var(--color-text-secondary)]">{profile.Title[language]}</p>
          <ul
            aria-label={labels.contact}
            className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-[var(--color-text-secondary)]"
          >
            {email && (
              <li>
                <a href={`mailto:${email}`} className="hover:text-[var(--color-accent)]">
                  {email}
                </a>
              </li>
            )}
            <li>
              <a href={SITE_URL} className="hover:text-[var(--color-accent)]">
                {site}
              </a>
            </li>
            {profile.Socials.map((social) => (
              <li key={`${social.Platform}-${social.Url}`}>
                <span className="sr-only">{SOCIAL_LABELS[social.Platform]}: </span>
                <a href={social.Url} rel="me" className="hover:text-[var(--color-accent)]">
                  {displayUrl(social.Url)}
                </a>
              </li>
            ))}
          </ul>
        </header>

        <CvSection title={labels.profile}>
          <div className="flex flex-col gap-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            {aboutParagraphs(profile.About[language]).map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
        </CvSection>

        {educationFirst ? educationBlock : experienceBlock}
        {educationFirst ? experienceBlock : educationBlock}

        {projects.length > 0 && (
          <CvSection title={labels.projects}>
            <ul className="flex flex-col gap-5">
              {projects.map((project, i) => (
                <li key={i} className="break-inside-avoid">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h3 className="font-bold">
                      {project.Name}
                      {project.MadeAt && (
                        <span className="font-normal text-[var(--color-text-secondary)]">
                          {' '}
                          · {labels.madeAt} {project.MadeAt}
                        </span>
                      )}
                    </h3>
                    <span className="text-sm text-[var(--color-text-secondary)]">
                      {DateConverter(language, project.Year)}
                    </span>
                  </div>
                  {project.Description[language] && (
                    <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                      {project.Description[language]}
                    </p>
                  )}
                  <TechLine items={project.BuiltWith} />
                  {project.Link && (
                    <a
                      href={project.Link}
                      className="mt-1 inline-block text-xs text-[var(--color-accent)] hover:underline"
                    >
                      {displayUrl(project.Link)}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </CvSection>
        )}

        {skills.length > 0 && (
          <CvSection title={labels.skills}>
            <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">{skills.join(' · ')}</p>
          </CvSection>
        )}

        {languages.length > 0 && (
          <CvSection title={labels.languages}>
            <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-[var(--color-text-secondary)]">
              {languages.map((item, i) => (
                <li key={i}>
                  <span className="font-bold text-[var(--color-text-primary)]">{item.Name[language]}</span>
                  {item.Level[language] && <> – {item.Level[language]}</>}
                </li>
              ))}
            </ul>
          </CvSection>
        )}
      </main>

      <footer className="print:hidden mx-auto mt-8 max-w-[210mm] text-xs text-[var(--color-text-secondary)]">
        <LegalLinks lang={language} />
      </footer>
    </div>
  );
}

function CvSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8 last:mb-0">
      <h2 className="mb-3 break-after-avoid text-sm font-black uppercase tracking-widest text-[var(--color-accent)]">
        {title}
      </h2>
      {children}
    </section>
  );
}

function TechLine({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return <p className="mt-1 text-xs text-[var(--color-text-quote)]">{items.join(' · ')}</p>;
}

export const getStaticProps: GetStaticProps<CvProps> = async () => {
  const [profile, jobs, projects, education] = await Promise.all([
    getProfile(),
    getExperience(),
    getProjects(),
    getEducation(),
  ]);
  return {
    props: {
      profile,
      jobs,
      projects: cvProjects(projects),
      education,
      email: getContactConfig().email,
    },
    // Safety-net fallback; admin saves revalidate /cv on demand.
    revalidate: 3600,
  };
};
