import { expect, Page, test } from "@playwright/test";
import { waitForHydration } from "./helpers";
import { E2E_ADMIN_PASSWORD } from "./env";

// Visual regression tests: screenshot comparison of the homepage in both
// themes and both languages (desktop + mobile width), of `/projects`, of
// the CV (screen + print) and of the legal pages. Baselines live in `e2e/visual.spec.ts-snapshots/`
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

type Theme = (typeof themes)[number];
type Lang = (typeof languages)[number];

async function openPage(page: Page, path: string, theme: Theme, lang: Lang) {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.goto(lang === "de" ? path : `${path}?lang=en`);
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  await waitForHydration(page);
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
 * The pages scroll inside a fixed, 100vh-high container, so neither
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

const screenshotOptions = (page: Page) => ({
  animations: "disabled" as const,
  // The copyright year changes every January.
  mask: [page.locator("footer > p"), page.locator("footer > span")],
  // A little slack for anti-aliasing differences.
  maxDiffPixelRatio: 0.01,
});

for (const theme of themes) {
  for (const lang of languages) {
    test(`homepage ${theme} ${lang}`, async ({ page }) => {
      await openPage(page, "/", theme, lang);
      await growViewportToContent(page);
      await expect(page).toHaveScreenshot(`home-${theme}-${lang}.png`, screenshotOptions(page));
    });
  }

  test(`homepage mobile ${theme}`, async ({ page }) => {
    // iPhone-ish width; the sidebar stacks above the sections here.
    await page.setViewportSize({ width: 390, height: 844 });
    await openPage(page, "/", theme, "de");
    await growViewportToContent(page);
    await expect(page).toHaveScreenshot(`home-mobile-${theme}-de.png`, screenshotOptions(page));
  });

  test(`/projects ${theme}`, async ({ page }) => {
    await openPage(page, "/projects", theme, "de");
    await growViewportToContent(page);
    await expect(page).toHaveScreenshot(`projects-${theme}-de.png`, screenshotOptions(page));
  });

  test(`/cv ${theme}`, async ({ page }) => {
    await openPage(page, "/cv", theme, "de");
    await growViewportToContent(page);
    await expect(page).toHaveScreenshot(`cv-${theme}-de.png`, screenshotOptions(page));
  });
}

// What lands on paper: print media, whatever the screen theme.
test("/cv print", async ({ page }) => {
  await openPage(page, "/cv", "dark", "de");
  await page.emulateMedia({ media: "print", colorScheme: "dark", reducedMotion: "reduce" });
  await growViewportToContent(page);
  await expect(page).toHaveScreenshot("cv-print-de.png", screenshotOptions(page));
});

// The legal pages still contain placeholders (see TODO-Jason.md); once the
// real texts are in, re-record these two baselines.
for (const path of ["/impressum", "/privacy"]) {
  test(`${path} dark`, async ({ page }) => {
    await openPage(page, path, "dark", "de");
    await growViewportToContent(page);
    await expect(page).toHaveScreenshot(`${path.slice(1)}-dark-de.png`, screenshotOptions(page));
  });
}

// The education list is empty in the seed, so the pages above don't show it.
// These store two sample entries through the admin API, shoot the section and
// the printed CV, and put the empty seed back afterwards.
test.describe("with education entries", () => {
  test.describe.configure({ mode: "serial" });

  const sample = [
    {
      Institution: "Beispiel-Hochschule",
      Degree: { de: "B.Sc. Informatik", en: "B.Sc. Computer Science" },
      Period: "2018 - 2021",
      Location: "Hamburg",
      Description: {
        de: "Schwerpunkt Softwaretechnik und verteilte Systeme.",
        en: "Focus on software engineering and distributed systems.",
      },
      Link: "https://example.com",
      Certificate: "/documents/EI-Arbeitszeugnis.pdf",
    },
    {
      Institution: "Beispiel-Akademie",
      Degree: { de: "Fachinformatiker Anwendungsentwicklung", en: "IT specialist, application development" },
      Period: "2016 - 2018",
      Location: "",
      Description: { de: "", en: "" },
      Link: "",
      Certificate: "",
    },
  ];

  async function putEducation(page: Page, data: unknown) {
    const login = await page.request.post("/api/admin/login", {
      data: { password: E2E_ADMIN_PASSWORD },
    });
    expect(login.status()).toBe(200);
    const res = await page.request.put("/api/admin/education", { data });
    expect(res.status()).toBe(200);
  }

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage();
    await putEducation(page, sample);
    await page.close();
  });

  test.afterAll(async ({ browser }) => {
    const page = await browser.newPage();
    await putEducation(page, []);
    await page.close();
  });

  for (const theme of themes) {
    test(`education section ${theme}`, async ({ page }) => {
      await openPage(page, "/", theme, "de");
      await growViewportToContent(page);
      await expect(page.locator("section#education")).toHaveScreenshot(
        `education-${theme}-de.png`,
        screenshotOptions(page),
      );
    });
  }

  test("/cv print with education", async ({ page }) => {
    await openPage(page, "/cv", "dark", "de");
    await page.emulateMedia({ media: "print", colorScheme: "dark", reducedMotion: "reduce" });
    await growViewportToContent(page);
    await expect(page).toHaveScreenshot("cv-print-education-de.png", screenshotOptions(page));
  });
});
