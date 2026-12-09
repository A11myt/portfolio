import { getRedis } from "@/src/lib/redis";
import experienceSeed from "@/data/Experience.json";
import projectsSeed from "@/data/Projects.json";
import profileSeed from "@/data/Profile.json";
import educationSeed from "@/data/Education.json";
import { Education, Job, GithubProject, Profile } from "@/src/types/Types";

const EXPERIENCE_KEY = "content:experience";
const PROJECTS_KEY = "content:projects";
const PROFILE_KEY = "content:profile";
const EDUCATION_KEY = "content:education";

const EDUCATION_SEED = educationSeed as Education[];

export const PROFILE_SEED = profileSeed as Profile;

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

export async function getEducation(): Promise<Education[]> {
  const redis = getRedis();
  if (!redis) return EDUCATION_SEED;
  try {
    const stored = await redis.get<Education[]>(EDUCATION_KEY);
    return stored ?? EDUCATION_SEED;
  } catch {
    return EDUCATION_SEED;
  }
}

export async function saveEducation(education: Education[]): Promise<void> {
  const redis = getRedis();
  if (!redis) {
    throw new Error(
      "REDIS_REST_URL / REDIS_REST_TOKEN are not configured — cannot persist content.",
    );
  }
  await redis.set(EDUCATION_KEY, education);
}

export async function getProfile(): Promise<Profile> {
  const redis = getRedis();
  if (!redis) return PROFILE_SEED;
  try {
    const stored = await redis.get<Profile>(PROFILE_KEY);
    return stored ?? PROFILE_SEED;
  } catch {
    return PROFILE_SEED;
  }
}

/** Just the owner's name, for page titles and footers. */
export async function getOwnerName(): Promise<string> {
  return (await getProfile()).Name;
}

export async function saveProfile(profile: Profile): Promise<void> {
  const redis = getRedis();
  if (!redis) {
    throw new Error(
      "REDIS_REST_URL / REDIS_REST_TOKEN are not configured — cannot persist content.",
    );
  }
  await redis.set(PROFILE_KEY, profile);
}

export type ContentSource = "redis" | "seed";

export type ContentStatus = {
  /** not-configured: env vars missing; unreachable: Redis errored. */
  redis: "connected" | "not-configured" | "unreachable";
  experience: { source: ContentSource; count: number };
  projects: { source: ContentSource; count: number };
  education: { source: ContentSource; count: number };
  profile: { source: ContentSource };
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
    education: { source: "seed", count: EDUCATION_SEED.length },
    profile: { source: "seed" },
  });
  const redis = getRedis();
  if (!redis) return seedStatus("not-configured");
  try {
    const [jobs, projects, profile, education] = await Promise.all([
      redis.get<Job[]>(EXPERIENCE_KEY),
      redis.get<GithubProject[]>(PROJECTS_KEY),
      redis.get<Profile>(PROFILE_KEY),
      redis.get<Education[]>(EDUCATION_KEY),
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
      education: education
        ? { source: "redis", count: education.length }
        : seed.education,
      profile: { source: profile ? "redis" : "seed" },
    };
  } catch {
    return seedStatus("unreachable");
  }
}
