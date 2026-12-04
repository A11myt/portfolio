import { Redis } from "@upstash/redis";
import experienceSeed from "@/data/Experience.json";
import projectsSeed from "@/data/Projects.json";
import { Job, GithubProject } from "@/src/types/Types";

const EXPERIENCE_KEY = "content:experience";
const PROJECTS_KEY = "content:projects";

function getRedis(): Redis | null {
  const url = process.env.REDIS_REST_URL;
  const token = process.env.REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

// Falls back to the bundled data/*.json seed whenever Redis is unset,
// unreachable, or simply hasn't been written to yet — the site must keep
// working before an admin has ever saved anything.
export async function getExperience(): Promise<Job[]> {
  const redis = getRedis();
  if (!redis) return experienceSeed as Job[];
  try {
    const stored = await redis.get<Job[]>(EXPERIENCE_KEY);
    return stored ?? (experienceSeed as Job[]);
  } catch {
    return experienceSeed as Job[];
  }
}

export async function saveExperience(jobs: Job[]): Promise<void> {
  const redis = getRedis();
  if (!redis) {
    throw new Error(
      "REDIS_REST_URL / REDIS_REST_TOKEN are not configured — cannot persist content.",
    );
  }
  await redis.set(EXPERIENCE_KEY, jobs);
}

export async function getProjects(): Promise<GithubProject[]> {
  const redis = getRedis();
  if (!redis) return projectsSeed as GithubProject[];
  try {
    const stored = await redis.get<GithubProject[]>(PROJECTS_KEY);
    return stored ?? (projectsSeed as GithubProject[]);
  } catch {
    return projectsSeed as GithubProject[];
  }
}

export async function saveProjects(projects: GithubProject[]): Promise<void> {
  const redis = getRedis();
  if (!redis) {
    throw new Error(
      "REDIS_REST_URL / REDIS_REST_TOKEN are not configured — cannot persist content.",
    );
  }
  await redis.set(PROJECTS_KEY, projects);
}

export type ContentSource = "redis" | "seed";

export type ContentStatus = {
  /** not-configured: env vars missing; unreachable: Redis errored. */
  redis: "connected" | "not-configured" | "unreachable";
  experience: { source: ContentSource; count: number };
  projects: { source: ContentSource; count: number };
};

/**
 * Where the public site currently gets its content from, for the admin
 * dashboard. "seed" means data/*.json is shown because nothing was saved to
 * Redis yet (or Redis isn't usable).
 */
export async function getContentStatus(): Promise<ContentStatus> {
  const seedStatus = (redis: ContentStatus["redis"]): ContentStatus => ({
    redis,
    experience: { source: "seed", count: (experienceSeed as Job[]).length },
    projects: { source: "seed", count: (projectsSeed as GithubProject[]).length },
  });
  const redis = getRedis();
  if (!redis) return seedStatus("not-configured");
  try {
    const [jobs, projects] = await Promise.all([
      redis.get<Job[]>(EXPERIENCE_KEY),
      redis.get<GithubProject[]>(PROJECTS_KEY),
    ]);
    const seed = seedStatus("connected");
    return {
      redis: "connected",
      experience: jobs
        ? { source: "redis", count: jobs.length }
        : seed.experience,
      projects: projects
        ? { source: "redis", count: projects.length }
        : seed.projects,
    };
  } catch {
    return seedStatus("unreachable");
  }
}
