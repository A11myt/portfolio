import { APIRequestContext, expect, Page, test } from "@playwright/test";
import experienceSeed from "../data/Experience.json";
import projectsSeed from "../data/Projects.json";
import { E2E_ADMIN_PASSWORD, FAKE_UPSTASH_URL } from "./env";
import { trackConsoleErrors } from "./helpers";

// These tests write to the (fake) content store and revalidate the public
// pages, so they run one after another and put the seed back at the end.
// The store is shared by the whole run: don't use --repeat-each with several
// workers on this file.
test.describe.configure({ mode: "serial" });

async function fakeStore(request: APIRequestContext) {
  const res = await request.get(`${FAKE_UPSTASH_URL}/__dump`);
  return (await res.json()) as Record<string, string>;
}

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.locator('input[type="password"]').fill(E2E_ADMIN_PASSWORD);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin$/);
}

test.beforeAll(async ({ request }) => {
  await request.post(`${FAKE_UPSTASH_URL}/__reset`);
});

test.afterAll(async ({ browser, request }) => {
  // Store the seed again so the revalidated pages in .next match the build.
  const page = await browser.newPage();
  await login(page);
  for (const [path, body] of [
    ["/api/admin/projects", projectsSeed],
    ["/api/admin/experience", experienceSeed],
  ] as const) {
    const res = await page.request.put(path, { data: body });
    expect(res.status(), `restore ${path}`).toBe(200);
  }
  await page.close();
  await request.post(`${FAKE_UPSTASH_URL}/__reset`);
});

test("login, navigate and log out", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await login(page);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(page.locator("#project-0-Name")).toHaveValue(projectsSeed[0].Name);

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/admin/projects");
  await expect(page).toHaveURL(/\/admin\/login$/);
  expect(errors).toEqual([]);
});

test("invalid fields are shown at the field and nothing is saved", async ({
  page,
  request,
}) => {
  await login(page);
  await page.goto("/admin/projects");
  const before = await fakeStore(request);
  const name = page.locator("#project-0-Name");
  const year = page.locator("#project-0-Year");
  await expect(name).toHaveValue(projectsSeed[0].Name);

  // Errors appear after leaving a field ...
  await year.fill("2026-03");
  await year.blur();
  await expect(year).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Use the format MM-YYYY, e.g. 03-2026.")).toBeVisible();

  // ... and for every field once a save is attempted.
  await name.fill("");
  await page.getByRole("button", { name: "Save All" }).click();
  await expect(page.getByRole("status")).toHaveText("Fix 2 fields before saving.");
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(year).toBeFocused();
  // The error text is linked to the input for screen readers.
  await expect(name).toHaveAccessibleDescription("Name is required.");

  expect(await fakeStore(request)).toEqual(before);
});

test("saving projects updates the store and the public pages", async ({
  page,
  request,
}) => {
  await login(page);
  await page.goto("/admin/projects");
  await page.locator("#project-0-Name").fill("  E2E Portfolio  ");
  await page.getByRole("button", { name: "Save All" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");

  await expect(page.getByText("Unsaved changes")).toBeHidden();
  await expect(page.locator("#project-0-Name")).toHaveValue("E2E Portfolio");
  const view = page.getByRole("link", { name: "View on site ↗" });
  await expect(view).toHaveAttribute("href", "/projects");

  // Editing again makes the "Saved." state stale.
  await page.locator("#project-0-MadeAt").fill("x");
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await expect(view).toBeHidden();
  await expect(page.getByRole("status")).toHaveText("");
  await page.locator("#project-0-MadeAt").fill(projectsSeed[0].MadeAt);
  await expect(page.getByText("Unsaved changes")).toBeHidden();

  const stored = JSON.parse((await fakeStore(request))["content:projects"]);
  expect(stored).toHaveLength(projectsSeed.length);
  expect(stored[0].Name).toBe("E2E Portfolio"); // trimmed by the API

  // On-demand revalidation: no redeploy, no waiting for the 1 h fallback.
  await page.goto("/projects");
  await expect(page.getByRole("cell", { name: "E2E Portfolio" })).toBeVisible();
  await page.goto("/");
  await expect(page.locator("#projects").getByText("E2E Portfolio")).toBeVisible();
});

test("a new experience entry survives a reload", async ({ page }) => {
  await login(page);
  await page.goto("/admin/experience");
  const count = experienceSeed.length;
  await expect(page.locator(`#job-${count - 1}-Company`)).toBeVisible();

  await page.getByRole("button", { name: "+ Add entry" }).click();
  await page.locator(`#job-${count}-Company`).fill("E2E GmbH");
  await page.locator(`#job-${count}-Belonging`).fill("2026 - Present");
  await page.locator(`#job-${count}-Description-de`).fill("Deutscher Text");
  await page.locator(`#job-${count}-Description-en`).fill("English text");
  await page.getByRole("button", { name: "Save All" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");

  await page.reload();
  await expect(page.locator(`#job-${count}-Company`)).toHaveValue("E2E GmbH");
  await page.goto("/");
  await expect(page.locator("#experience").getByText("E2E GmbH")).toBeVisible();
});

test.describe("unsaved changes", () => {
  test("nav links and logout ask before discarding edits", async ({ page }) => {
    await login(page);
    await page.goto("/admin/projects");
    await expect(page.getByText("Unsaved changes")).toBeHidden();
    await page.locator("#project-1-Name").fill("Pending edit");
    await expect(page.getByText("Unsaved changes")).toBeVisible();

    const prompts: string[] = [];
    page.once("dialog", (d) => {
      prompts.push(d.message());
      void d.dismiss();
    });
    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/admin\/projects$/);
    await expect(page.locator("#project-1-Name")).toHaveValue("Pending edit");
    expect(prompts).toEqual([
      "You have unsaved changes. Leave this page and discard them?",
    ]);

    page.once("dialog", (d) => void d.dismiss());
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/admin\/projects$/);

    page.once("dialog", (d) => void d.accept());
    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/admin$/);
  });

  test("closing the tab with edits triggers the browser prompt", async ({ page }) => {
    await login(page);
    await page.goto("/admin/experience");
    await page.locator("#job-0-Company").fill("Pending");
    const dialog = page.waitForEvent("dialog");
    await page.close({ runBeforeUnload: true });
    const d = await dialog;
    expect(d.type()).toBe("beforeunload");
    await d.accept();
  });

  test("an expired session keeps the edits and says what to do", async ({
    page,
    context,
    request,
  }) => {
    await login(page);
    await page.goto("/admin/experience");
    await page.locator("#job-0-Company").fill("Keep me");
    await context.clearCookies();
    await page.getByRole("button", { name: "Save All" }).click();
    await expect(page.getByRole("status")).toContainText("Session expired");
    await expect(page.locator("#job-0-Company")).toHaveValue("Keep me");
    await expect(page.getByText("Unsaved changes")).toBeVisible();
    const stored = (await fakeStore(request))["content:experience"];
    expect(stored ?? "").not.toContain("Keep me");
  });

  test("a failed load shows an error instead of an empty editor", async ({ page }) => {
    await login(page);
    await page.route("**/api/admin/projects", (route) =>
      route.fulfill({ status: 500, body: "boom" }),
    );
    await page.goto("/admin/projects");
    await expect(
      page.getByRole("alert").filter({ hasText: "Could not load projects" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Save All" })).toHaveCount(0);
  });
});
