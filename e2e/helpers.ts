import { Page } from "@playwright/test";

// Vercel Analytics/Speed Insights scripts only exist on Vercel; locally they
// 404 and the browser logs that as a console error. Everything else counts.

/** Collects console errors and uncaught exceptions for the page's lifetime. */
export function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const location = msg.location().url ?? "";
    const text = `${msg.text()} ${location}`;
    if (text.includes("/_vercel/")) return;
    errors.push(text);
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}
