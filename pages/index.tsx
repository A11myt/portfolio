import { useEffect, useRef, useState } from "react";
import { GetStaticProps } from "next";
import Owner from "@/src/components/Home/Owner";
import About from "@/src/components/Home/About";
import Experience from "@/src/components/Home/Experience";
import Projects from "@/src/components/Home/Projects";
import EducationList from "@/src/components/Home/Education";
import Contact, { ContactConfig } from "@/src/components/Home/Contact";
import ThemeToggle from "@/src/components/ThemeToggle";
import LanguageToggle from "@/src/components/LanguageToggle";
import { useLanguage } from "@/src/context/LanguageContext";
import {
  getEducation,
  getExperience,
  getProfile,
  getProjects,
} from "@/src/lib/content";
import { getContactConfig } from "@/src/lib/contactConfig";
import { Education, Job, GithubProject, Profile } from "@/src/types/Types";
import Seo from "@/src/components/Seo";
import LegalLinks from "@/src/components/Legal/LegalLinks";
import { SITE_URL } from "@/src/lib/seo";

type HomeProps = {
  jobs: Job[];
  projects: GithubProject[];
  contact: ContactConfig;
  profile: Profile;
  education: Education[];
};

export default function Home({
  jobs,
  projects,
  contact,
  profile,
  education,
}: HomeProps) {
  const showContact = contact.formEnabled || contact.email !== null;
  const showEducation = education.length > 0;
  const educationFirst = profile.EducationFirst === true;

  const [locationHash, setLocationHash] = useState("#about");
  const observerReady = useRef(false);
  const programmaticScroll = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const { language } = useLanguage();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash;
      // Syncing from an external source (the URL) once on mount; this can't
      // be a lazy initial state because the server has no window.location.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocationHash(hash || "#about");
      if (hash) {
        const element = document.getElementById(hash.replace("#", ""));
        if (element) {
          element.scrollIntoView({ behavior: "smooth" });
        }
      }
    }
  }, []);

  const handleItemClick = (hash: string) => {
    const element = document.getElementById(hash.replace("#", ""));
    if (!element) return;

    setLocationHash(hash);
    window.history.replaceState(null, "", hash);

    // Pause the observer while the smooth scroll passes through other
    // sections, otherwise they briefly (or permanently) steal the highlight.
    programmaticScroll.current = true;
    const container = scrollContainerRef.current;
    const release = () => {
      programmaticScroll.current = false;
      clearTimeout(fallback);
      container?.removeEventListener("scrollend", release);
    };
    container?.addEventListener("scrollend", release, { once: true });
    // Browsers without `scrollend` (or a click that doesn't scroll at all).
    const fallback = setTimeout(release, 1200);

    element.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    observerReady.current = false;

    // A section is "active" while it crosses the horizontal centre line of the
    // viewport. Unlike a 50 % visibility threshold this also works for
    // sections taller than twice the viewport (e.g. #projects on mobile).
    const observer = new IntersectionObserver(
      (entries) => {
        if (!observerReady.current || programmaticScroll.current) return;
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("id");
            if (id && `#${id}` !== window.location.hash) {
              window.history.replaceState(null, "", `#${id}`);
              setLocationHash(`#${id}`);
            }
          }
        });
      },
      { rootMargin: "-50% 0px -50% 0px", threshold: 0 },
    );

    const sections = document.querySelectorAll("section[id]");
    sections.forEach((section) => observer.observe(section));

    // Skip the initial intersection batch (fires synchronously on observe())
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        observerReady.current = true;
      });
    });

    return () => observer.disconnect();
  }, []);

  const educationSection = showEducation && (
    <section id="education" title="Education">
      <EducationList entries={education} lang={language} />
    </section>
  );

  return (
    <div
      ref={scrollContainerRef}
      className={`bg-grid overflow-auto w-full h-[100vh] fixed`}
    >
      <Seo
        title={`${profile.Name} - Portfolio`}
        description={`${profile.Name}'s portfolio website — ${profile.Title.en} projects, experience and skills.`}
        path="/"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: profile.Name,
          jobTitle: profile.Title[language],
          url: SITE_URL,
          sameAs: profile.Socials.map((link) => link.Url),
          ...((profile.Languages ?? []).length > 0 && {
            knowsLanguage: (profile.Languages ?? []).map((item) => item.Name.en),
          }),
          ...(showEducation && {
            alumniOf: education.map((entry) => ({
              "@type": "EducationalOrganization",
              name: entry.Institution,
              ...(entry.Link && { url: entry.Link }),
            })),
          }),
        }}
      />
      <div>
        <main className="mx-auto h-full w-full min-h-screen max-w-screen-xl px-6 py-12 font-sans md:px-12 md:py-20 lg:px-24 lg:py-0 text-[var(--color-text-primary)]">
          <div className="lg:flex h-full lg:justify-between lg:gap-4">
            <Owner
              location={locationHash}
              handleItemClick={handleItemClick}
              language={language}
              profile={profile}
              showContact={showContact}
              showEducation={showEducation}
            />
            <div className="flex flex-col h-full w-full gap-y-4">
              <section className=" lg:pb-20 lg:py-24" id="about" title="About">
                <About text={profile.About[language]} />
              </section>
              {educationFirst && educationSection}
              <section id="experience" title="Experience">
                <Experience jobs={jobs} lang={language} />
              </section>
              {!educationFirst && educationSection}
              <section id="projects" title="Projects">
                <Projects projects={projects} lang={language} />
              </section>
              {showContact && (
                <section id="contact" title="Contact">
                  <Contact lang={language} config={contact} />
                </section>
              )}
              <footer className="flex flex-col gap-2 pb-4 xl:pb-24">
                <p>
                  &copy; {new Date().getFullYear()} {profile.Name}. All Rights
                  Reserved.
                </p>
                <LegalLinks lang={language} />
              </footer>
            </div>
          </div>
          <div className="z-10 fixed right-4 top-4 flex items-center gap-4">
            <ThemeToggle />
            <LanguageToggle />
          </div>
        </main>
      </div>
    </div>
  );
}

export const getStaticProps: GetStaticProps<HomeProps> = async () => {
  const [jobs, projects, profile, education] = await Promise.all([
    getExperience(),
    getProjects(),
    getProfile(),
    getEducation(),
  ]);
  return {
    props: { jobs, projects, profile, education, contact: getContactConfig() },
    // Safety-net fallback; admin saves trigger on-demand revalidation instead.
    revalidate: 3600,
  };
};
