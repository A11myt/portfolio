import type { NextApiResponse } from "next";

/** The printable CV, built from profile + experience + projects. */
export const CV_PATH = "/cv";

/** Public pages whose static HTML shows profile data (name in title/footer). */
export const PROFILE_PAGES = ["/", "/projects", "/manifest", "/impressum", "/privacy", CV_PATH];

/** Public pages that render the experience list. */
export const EXPERIENCE_PAGES = ["/", CV_PATH];

/** Public pages that render the education list. */
export const EDUCATION_PAGES = ["/", CV_PATH];

/** Public pages that render projects. */
export const PROJECTS_PAGES = ["/", "/projects", CV_PATH];

/**
 * On-demand revalidation after an admin save. Each path is tried on its own:
 * the data is already saved, so a failing page only logs (the hourly ISR
 * fallback catches up) and never turns the save into an error.
 */
export async function revalidatePages(
  res: Pick<NextApiResponse, "revalidate">,
  paths: readonly string[],
): Promise<void> {
  for (const path of paths) {
    try {
      await res.revalidate(path);
    } catch (err) {
      console.error(`Failed to revalidate ${path}`, err);
    }
  }
}
