import { expect, test } from "@playwright/test";
import { trackConsoleErrors } from "./helpers";

test.describe("homepage", () => {
  test("loads all sections without console errors", async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Jason Johnson" })).toBeVisible();
    for (const id of ["about", "experience", "projects"]) {
      await expect(page.locator(`section#${id}`)).toBeAttached();
    }
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  test("switches language with the keyboard and remembers it", async ({ page }) => {
    await page.goto("/");
    const toEnglish = page.getByRole("button", { name: "Switch to English" });
    await toEnglish.focus();
    await page.keyboard.press("Enter");

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    const nav = page.getByRole("navigation", { name: "Sections" });
    await expect(nav.getByRole("link", { name: "Experience" })).toBeVisible();

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("button", { name: "Auf Deutsch umschalten" }).press("Space");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
  });

  test("?lang=en wins on first load", async ({ page }) => {
    await page.goto("/?lang=en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("toggles the theme with the keyboard, without a flash on reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: "Toggle color scheme" }).press("Enter");
    await expect(html).toHaveAttribute("data-theme", "light");

    // The inline script in _document must stamp the stored theme before
    // hydration: check the raw server HTML + script result, not React state.
    await page.reload({ waitUntil: "commit" });
    await page.waitForFunction(() => document.documentElement.dataset.theme !== undefined);
    expect(await html.getAttribute("data-theme")).toBe("light");
  });

  test("section nav scrolls, highlights and updates the hash", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Abschnitte" });
    const projects = nav.getByRole("link", { name: "Projekte" });

    // Keyboard: the nav entries are real links now.
    await projects.focus();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/#projects$/);
    await expect(projects).toHaveAttribute("aria-current", "location");
    await expect(page.locator("section#projects")).toBeInViewport();
    // The highlight must not jump back while/after the smooth scroll ends.
    await page.waitForTimeout(1500);
    await expect(projects).toHaveAttribute("aria-current", "location");

    await nav.getByRole("link", { name: "Über mich" }).click();
    await expect(page).toHaveURL(/#about$/);
    await expect(page.locator("section#about")).toBeInViewport();
  });

  test("a deep link scrolls to its section", async ({ page }) => {
    await page.goto("/#experience");
    await expect(page.locator("section#experience")).toBeInViewport();
    await expect(
      page.getByRole("navigation", { name: "Abschnitte" }).getByRole("link", { name: "Erfahrung" }),
    ).toHaveAttribute("aria-current", "location");
  });
});

test.describe("other public pages", () => {
  test("/projects lists every project and sorts by year", async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/projects");
    const rows = page.locator("tbody tr");
    await expect(rows.first()).toBeVisible();
    expect(await rows.count()).toBeGreaterThan(3);

    const yearHeader = page.locator("th[aria-sort]");
    const before = await yearHeader.getAttribute("aria-sort");
    await yearHeader.getByRole("button").press("Enter");
    await expect(yearHeader).not.toHaveAttribute("aria-sort", before ?? "");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  for (const path of ["/impressum", "/privacy", "/manifest"]) {
    test(`${path} renders with footer legal links`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("link", { name: "Impressum" }).first()).toBeVisible();
    });
  }

  test("unknown routes get the 404 page", async ({ page }) => {
    const response = await page.goto("/does-not-exist");
    expect(response?.status()).toBe(404);
  });
});

test.describe("admin gate", () => {
  test("/admin redirects to the login page", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test("admin APIs answer 401 without a session", async ({ request }) => {
    for (const path of ["/api/admin/projects", "/api/admin/experience"]) {
      const res = await request.get(path);
      expect(res.status()).toBe(401);
    }
  });

  test("a wrong password shows an error and no session", async ({ page, context }) => {
    await page.goto("/admin/login");
    await page.locator('input[type="password"]').fill("nope");
    await page.keyboard.press("Enter");
    await expect(page.getByText("Wrong password.")).toBeVisible();
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === "admin_session")).toBeUndefined();
  });
});
