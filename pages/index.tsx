import { useEffect, useRef, useState } from "react";
import { GetStaticProps } from "next";
import Owner from "@/src/components/Home/Owner";
import About from "@/src/components/Home/About";
import Experience from "@/src/components/Home/Experience";
import Projects from "@/src/components/Home/Projects";
import Contact, { ContactConfig } from "@/src/components/Home/Contact";
import ThemeToggle from "@/src/components/ThemeToggle";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLanguage } from "@fortawesome/free-solid-svg-icons";
import { useLanguage } from "@/src/context/LanguageContext";
import { getExperience, getProjects } from "@/src/lib/content";
import { getContactConfig } from "@/src/lib/contactConfig";
import { Job, GithubProject } from "@/src/types/Types";
import Seo from "@/src/components/Seo";
import LegalLinks from "@/src/components/Legal/LegalLinks";
import { SITE_URL } from "@/src/lib/seo";

type HomeProps = {
  jobs: Job[];
  projects: GithubProject[];
  contact: ContactConfig;
};

export default function Home({ jobs, projects, contact }: HomeProps) {
  const showContact = contact.formEnabled || contact.email !== null;

  const [locationHash, setLocationHash] = useState("#about");
  const observerReady = useRef(false);
  const programmaticScroll = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const { language, toggleLanguage } = useLanguage();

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

  return (
    <div
      ref={scrollContainerRef}
      className={`bg-grid overflow-auto w-full h-[100vh] fixed`}
    >
      <Seo
        title="Jason Johnson - Portfolio"
        description="Jason Johnson's portfolio website — Full Stack Developer projects, experience and skills."
        path="/"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: "Jason Johnson",
          jobTitle: "Full Stack Developer",
          url: SITE_URL,
          sameAs: [
            "https://github.com/A11myt",
            "https://www.linkedin.com/in/jason-johnson-8b305b82/",
            "https://www.instagram.com/jason_jo94",
          ],
        }}
      />
      <div>
        <main className="mx-auto h-full w-full min-h-screen max-w-screen-xl px-6 py-12 font-sans md:px-12 md:py-20 lg:px-24 lg:py-0 text-[var(--color-text-primary)]">
          <div className="lg:flex h-full lg:justify-between lg:gap-4">
            <Owner
              location={locationHash}
              handleItemClick={handleItemClick}
              language={language}
              showContact={showContact}
            />
            <div className="flex flex-col h-full w-full gap-y-4">
              <section className=" lg:pb-20 lg:py-24" id="about" title="About">
                <About lang={language} />
              </section>
              <section id="experience" title="Experience">
                <Experience jobs={jobs} lang={language} />
              </section>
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
                  &copy; {new Date().getFullYear()} Jason Johnson. All Rights
                  Reserved.
                </p>
                <LegalLinks lang={language} />
              </footer>
            </div>
          </div>
          <div className="z-10 fixed right-4 top-4 flex items-center gap-4">
            <ThemeToggle />
            <FontAwesomeIcon
              icon={faLanguage}
              className="h-10 cursor-pointer"
              onClick={() => toggleLanguage()}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

export const getStaticProps: GetStaticProps<HomeProps> = async () => {
  const [jobs, projects] = await Promise.all([getExperience(), getProjects()]);
  return {
    props: { jobs, projects, contact: getContactConfig() },
    // Safety-net fallback; admin saves trigger on-demand revalidation instead.
    revalidate: 3600,
  };
};
