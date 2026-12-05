import { expect, Page, test } from "@playwright/test";

// Visual regression tests: screenshot comparison of the homepage in both
// themes and both languages. Baselines live in `e2e/visual.spec.ts-snapshots/`
// and are platform-specific (font rendering), so they are only valid for the
// Linux Chromium this suite was recorded with.
//
// Runs in its own Playwright project after `contact` (see playwright.config.ts):
// by then `/` has been regenerated with the contact env, so the page looks the
// same on every run, no matter whether `npm run e2e` ran before since the last
// build. Intentional UI change? Re-record with
//   npm run e2e:update-snapshots
// and look at the new PNGs before committing them.

const themes = ["dark", "light"] as const;
const languages = ["de", "en"] as const;

async function openHome(page: Page, theme: (typeof themes)[number], lang: (typeof languages)[number]) {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.goto(lang === "de" ? "/" : "/?lang=en");
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  // Lazy-loaded project images: make sure they are all decoded before shooting.
  await page.locator("img").evaluateAll((imgs) =>
    Promise.all(
      (imgs as HTMLImageElement[]).map((img) => {
        img.loading = "eager";
        return img.decode().catch(() => undefined);
      }),
    ),
  );
}

/**
 * The homepage scrolls inside a fixed, 100vh-high container, so neither
 * `fullPage` nor element screenshots see below the first screen. Instead the
 * viewport is grown to the content height, which makes the whole page fit.
 */
async function growViewportToContent(page: Page) {
  const width = page.viewportSize()?.width ?? 1280;
  const height = await page.evaluate(() =>
    Math.max(...[...document.querySelectorAll("div")].map((el) => el.scrollHeight)),
  );
  await page.setViewportSize({ width, height });
  // The layout reflows for the new height; wait until it has settled.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

for (const theme of themes) {
  for (const lang of languages) {
    test(`homepage ${theme} ${lang}`, async ({ page }) => {
      await openHome(page, theme, lang);
      await growViewportToContent(page);
      await expect(page).toHaveScreenshot(`home-${theme}-${lang}.png`, {
        animations: "disabled",
        // The copyright year changes every January.
        mask: [page.locator("footer > p")],
        // A little slack for anti-aliasing differences.
        maxDiffPixelRatio: 0.01,
      });
    });
  }
}
