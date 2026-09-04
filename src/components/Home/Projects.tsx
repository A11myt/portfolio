"use client";
import React, { useState } from "react";
import { ProjectCard } from "@/src/components/Card";
import Link from "next/link";
import { GithubProject, Language } from "@/src/types/Types";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

export default function Projects(props: {
  projects: GithubProject[];
  lang: Language;
}) {
  const [hoveredJob, setHoveredProject] = useState<string | null>(null);
  const label: string[] =
    props.lang == "de" ? labelStore["de"] : labelStore["en"];

  return (
    <div className=" flex flex-col gap-3">
      {props.projects.map((repo) =>
        repo.frontPage ? (
          <div
            key={repo.Name}
            onMouseEnter={() => setHoveredProject(repo.Name)}
            onMouseLeave={() => setHoveredProject(null)}
            onTouchStart={() => setHoveredProject(repo.Name)}
            onTouchEnd={() => setHoveredProject(null)}
            className={`duration-300 ${
              hoveredJob && hoveredJob !== repo.Name ? "opacity-50" : ""
            }`}
          >
            <ProjectCard repo={repo} lang={props.lang} />
          </div>
        ) : null,
      )}
      <Link
        href={`/projects?lang=${props.lang}`}
        className="group inline-flex items-center gap-2 py-2 hover:text-[var(--color-accent)]"
      >
        {label[1]}
        <FontAwesomeIcon
          icon={faArrowRight}
          className="w-4 h-4 -rotate-45 duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--color-accent)]"
        />
      </Link>
    </div>
  );
}

const labelStore = {
  de: ["Projekt", "Projekt Archive"],
  en: ["Project", "All Projects"],
};
