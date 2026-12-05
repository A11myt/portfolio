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

/**
 * Waits until the page has loaded and React has hydrated it, then gives
 * effects two animation frames to run. Use this instead of
 * `waitForLoadState("networkidle")`: Next prefetches links and images in the
 * background, so "no request for 500 ms" is not guaranteed to happen (it
 * occasionally timed out on the first run after a fresh build), and it isn't
 * what the tests actually care about anyway — hydration errors and other
 * console errors are logged once React has taken over the page.
 */
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForLoadState("load");
  await page.waitForFunction(() => {
    const root = document.getElementById("__next");
    const first = root?.firstElementChild;
    // React tags every hydrated DOM node with a `__reactFiber$<id>` key.
    return !!first && Object.keys(first).some((key) => key.startsWith("__reactFiber$"));
  });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}
