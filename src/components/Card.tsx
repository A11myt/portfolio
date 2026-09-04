"use client";
import React from "react";
import { useState, useEffect } from "react";
import Image from "next/image";
import { GithubProject, Language, Job } from "../types/Types";

export function ProjectCard(props: { repo: GithubProject; lang: Language }) {
  const [description, setDescription] = useState<string>("");

  useEffect(() => {
    setDescription(props.repo.Description[props.lang]);
  }, [props.repo.Description, props.lang]);

  const truncatedDescription =
    description.length > 255
      ? description.substring(0, 255) + "..."
      : description;
  return (
    <div
      className={`w-full p-2 min-h-40 rounded border border-transparent hover:bg-[var(--color-hover)] backdrop-blur hover:border-[var(--color-accent)]/50 hover:shadow-[0_0_10px_var(--color-accent)] ${props.repo.Image ? "grid md:grid-cols-[33%_66%]" : ""}`}
    >
      {props.repo.Image && (
        <div className="flex flex-row gap-4 h-full">
          <Image
            src={props.repo.Image}
            alt={props.repo.Name}
            className="w-full self-center"
            loading="lazy"
            width={300}
            height={300}
          />
        </div>
      )}
      <div className="px-2 h-full gap-1 flex flex-col justify-between">
        <h2 className="font-bold text-lg">{props.repo.Name}</h2>
        <p>{truncatedDescription}</p>
        <div className="flex gap-2 pt-3 flex-wrap">
          {props.repo.BuiltWith.map((tech, index) => (
            <p
              key={index}
              className="text-xs rounded-full px-2 py-0.5 border bg-[var(--color-surface-alt)]/50 border-blue-600/50"
            >
              {tech}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

export function JobCard(props: {
  job: Job;
  lang: Language;
  onClick: () => void;
}) {
  const [description, setDescription] = useState<string>("");

  useEffect(() => {
    setDescription(props.job.Description[props.lang]);
  }, [props.job.Description, props.lang]);

  const truncatedDescription =
    description.length > 255
      ? description.substring(0, 255) + "..."
      : description;

  return (
    <div
      className={`duration-300 w-full md:grid md:grid-cols-[25%_75%] p-2 min-h-40 rounded border border-transparent hover:bg-[var(--color-hover)] backdrop-blur  cursor-pointer hover:shadow-[0_0_10px_var(--color-accent)] `}
      onClick={props.onClick}
    >
      <div className="hidden md:block text-sm text-gray-400">
        {props.job.Belonging}
      </div>
      <div className="px-2 h-full gap-1 flex flex-col justify-between">
        <h2 className="font-bold text-lg">{props.job.Company}</h2>
        <div className="md:hidden text-sm pb-2 text-gray-400">
          {props.job.Belonging}
        </div>
        <p className="">{truncatedDescription} </p>
        <div className="flex gap-2 pt-3 flex-wrap ">
          {props.job.Stack.map((tech, index) => (
            <p
              key={index}
              className="flex  rounded-full  px-2 py-0.5 border bg-[var(--color-surface-alt)]/50 border-blue-600/50"
            >
              {tech}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
