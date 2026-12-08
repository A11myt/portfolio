import type { SocialPlatform } from "@/src/types/Types";

/** Splits the stored About text into paragraphs (blank line = new paragraph). */
export function aboutParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
    .filter((p) => p !== "");
}

/** Accessible names for the icon links, also used as labels in the admin. */
export const SOCIAL_LABELS: Record<SocialPlatform, string> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  xing: "XING",
  x: "X",
  mastodon: "Mastodon",
  website: "Website",
};
