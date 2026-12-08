import { APIRequestContext, expect, Locator, Page, test } from "@playwright/test";
import jsQR from "jsqr";
import experienceSeed from "../data/Experience.json";
import projectsSeed from "../data/Projects.json";
import profileSeed from "../data/Profile.json";
import educationSeed from "../data/Education.json";
import { totpCode, TOTP_STEP_SECONDS } from "../src/lib/totp";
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

/** Rasterises the rendered QR <svg> in the browser and decodes it like a phone camera would. */
async function scanQrCode(svg: Locator): Promise<string | null> {
  const { width, height, data } = await svg.evaluate(async (el) => {
    const scale = 4;
    const box = el.getBoundingClientRect();
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(el))}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(box.width * scale);
    canvas.height = Math.round(box.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { width: pixels.width, height: pixels.height, data: Array.from(pixels.data) };
  });
  return jsQR(Uint8ClampedArray.from(data), width, height)?.data ?? null;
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
    ["/api/admin/profile", profileSeed],
    ["/api/admin/education", educationSeed],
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

test("logging out ends the session on every device", async ({ browser }) => {
  const laptop = await browser.newPage();
  const phone = await browser.newPage();
  await login(laptop);
  await login(phone);

  await laptop.getByRole("button", { name: "Log out" }).click();
  await expect(laptop).toHaveURL(/\/admin\/login$/);

  // The other session still has its cookie, but it no longer counts.
  expect(
    (await phone.context().cookies()).some((c) => c.name === "admin_session"),
  ).toBe(true);
  expect((await phone.request.get("/api/admin/status")).status()).toBe(401);
  await phone.goto("/admin/projects");
  await expect(phone).toHaveURL(/\/admin\/login$/);

  // A fresh login works again.
  await login(phone);
  expect((await phone.request.get("/api/admin/status")).status()).toBe(200);
  await laptop.close();
  await phone.close();
});

test("too many failed logins are blocked, other clients are not", async ({
  browser,
}) => {
  // Own client IP so the limit doesn't hit the other admin tests.
  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": "203.0.113.77" },
  });
  const page = await context.newPage();
  await page.goto("/admin/login");
  const password = page.getByLabel("Password");
  for (let i = 0; i < 10; i++) {
    await password.fill(`wrong-${i}`);
    const response = page.waitForResponse("**/api/admin/login");
    await page.getByRole("button", { name: "Sign in" }).click();
    expect((await response).status()).toBe(401);
    await expect(page.locator("form [role=alert]")).toHaveText("Wrong password.");
  }
  // Even the right password is refused now.
  await password.fill(E2E_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("form [role=alert]")).toHaveText(/Too many attempts/);
  await expect(page).toHaveURL(/\/admin\/login$/);
  await context.close();

  // Default client (no forwarded IP) can still log in.
  const other = await browser.newPage();
  await login(other);
  await other.close();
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

test("the CV lists only the projects marked \"Show on CV\"", async ({ page }) => {
  await login(page);
  const cvLink = page.getByRole("link", { name: /View \/ print CV/ });
  await expect(cvLink).toHaveAttribute("href", "/cv");

  await page.goto("/admin/projects");
  const name = await page.locator("#project-0-Name").inputValue();
  // Old entries without the field follow "Show on homepage".
  const onCv = page.getByRole("checkbox", { name: "Show on CV" }).first();
  await expect(onCv).toBeChecked();
  await onCv.uncheck();
  await page.getByRole("button", { name: "Save All" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");

  // Saving projects revalidates /cv; the homepage keeps the project.
  await page.goto("/cv");
  await expect(page.getByRole("heading", { level: 2, name: "Ausgewählte Projekte" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name, exact: true })).toHaveCount(0);
  await page.goto("/");
  await expect(page.locator("#projects").getByText(name, { exact: true })).toBeVisible();
});

test("editing the profile updates the homepage header, about text and links", async ({
  page,
  request,
}) => {
  await login(page);
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/profile$/);
  await expect(page.locator("#profile-Name")).toHaveValue(profileSeed.Name);

  // Rules are shared with the API: errors show at the field, nothing is sent.
  await page.locator("#profile-Title-en").fill("");
  // Leave the field first: its error text appears on blur and shifts the button.
  await page.locator("#profile-Title-en").blur();
  await page.getByRole("button", { name: "+ Add link" }).click();
  const newLink = profileSeed.Socials.length;
  await page.locator(`#profile-social-${newLink}-Platform`).selectOption("mastodon");
  await page.locator(`#profile-social-${newLink}-Url`).fill("mastodon.social/@e2e");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Fix 2 fields before saving.");
  await expect(page.getByText("Title (EN) is required.")).toBeVisible();
  await expect(page.getByText("URL must start with http:// or https://.")).toBeVisible();
  expect((await fakeStore(request))["content:profile"]).toBeUndefined();

  await page.locator("#profile-Title-en").fill("E2E Engineer");
  await page.locator(`#profile-social-${newLink}-Url`).fill(" https://mastodon.social/@e2e ");
  await page.getByRole("button", { name: "Remove Instagram" }).click();
  await page.locator("#profile-About-en").fill("First paragraph.\n\nSecond paragraph.");
  await page.locator("#profile-Name").fill("  E2E Person ");
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  await expect(page.locator("#profile-Name")).toHaveValue("E2E Person");
  await expect(page.getByRole("link", { name: "View on site ↗" })).toHaveAttribute(
    "href",
    "/#about",
  );

  const stored = JSON.parse((await fakeStore(request))["content:profile"]);
  expect(stored.Name).toBe("E2E Person");
  expect(stored.Socials.map((l: { Platform: string }) => l.Platform)).toEqual([
    "github",
    "linkedin",
    "mastodon",
  ]);

  await page.goto("/?lang=en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("E2E Person");
  await expect(page.getByRole("heading", { level: 2, name: "E2E Engineer" })).toBeVisible();
  const about = page.locator("#about p");
  await expect(about).toHaveText(["First paragraph.", "Second paragraph."]);
  await expect(page.getByRole("link", { name: "Mastodon" })).toHaveAttribute(
    "href",
    "https://mastodon.social/@e2e",
  );
  await expect(page.getByRole("link", { name: "Instagram" })).toHaveCount(0);
  await expect(page.locator("footer")).toContainText("E2E Person");

  // The name is also in the titles/footers of the other public pages.
  await page.goto("/projects?lang=en");
  await expect(page.getByRole("link", { name: "Back to E2E Person" })).toBeVisible();
  await expect(page).toHaveTitle("All Projects - E2E Person");
  for (const path of ["/impressum", "/privacy", "/manifest"]) {
    await page.goto(path);
    await expect(page.locator("footer"), path).toContainText("© ");
    await expect(page.locator("footer"), path).toContainText("E2E Person");
  }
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

test("education entries appear on the homepage (with nav item) and the CV", async ({
  page,
  request,
}) => {
  // Empty seed: no section, no nav item.
  await page.goto("/");
  await expect(page.locator("section#education")).toHaveCount(0);

  await login(page);
  await page.goto("/admin/education");
  await expect(page.getByText("No entries yet.")).toBeVisible();
  await page.getByRole("button", { name: "+ Add entry" }).click();
  // Required fields are checked at the field before anything is sent.
  await page.locator("#education-0-Link").fill("example.com");
  await page.locator("#education-0-Link").blur();
  await expect(page.locator("#education-0-Link-error")).toHaveText(
    "Link must start with http:// or https://.",
  );
  await page.locator("#education-0-Degree-de").fill("B.Sc. Informatik");
  await page.locator("#education-0-Degree-en").fill("B.Sc. Computer Science");
  await page.locator("#education-0-Institution").fill("  E2E University ");
  await page.locator("#education-0-Period").fill("2015 - 2018");
  await page.locator("#education-0-Location").fill("Cologne");
  await page.locator("#education-0-Link").fill("https://example.com");
  await page.locator("#education-0-Certificate").fill("/documents/EI-Arbeitszeugnis.pdf");
  await page.getByRole("button", { name: "Save All" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  const stored = JSON.parse((await fakeStore(request))["content:education"]);
  expect(stored[0].Institution).toBe("E2E University");

  await page.goto("/?lang=en");
  const section = page.locator("section#education");
  await expect(section.getByRole("heading", { name: "B.Sc. Computer Science" })).toBeVisible();
  await expect(section).toContainText("E2E University, Cologne");
  await expect(section.getByRole("link", { name: "Certificate (PDF) ↗" })).toHaveAttribute(
    "href",
    "/documents/EI-Arbeitszeugnis.pdf",
  );
  await expect(
    page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Education" }),
  ).toHaveAttribute("href", "#education");

  await page.goto("/cv?lang=de");
  await expect(page.getByRole("heading", { name: "Ausbildung" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "B.Sc. Informatik" })).toBeVisible();

  // Back to the empty seed so the visual baselines stay as they are.
  await page.goto("/admin");
  const res = await page.request.put("/api/admin/education", { data: educationSeed });
  expect(res.status()).toBe(200);
});

test("profile: languages and 'education first' change the CV and the homepage order", async ({
  page,
  request,
}) => {
  await login(page);
  const sample = [
    {
      Institution: "E2E University",
      Degree: { de: "B.Sc. Informatik", en: "B.Sc. Computer Science" },
      Period: "2015 - 2018",
      Location: "",
      Description: { de: "", en: "" },
      Link: "",
      Certificate: "",
    },
  ];
  const put = await page.request.put("/api/admin/education", { data: sample });
  expect(put.status()).toBe(200);

  await page.goto("/admin/profile");
  await page.getByRole("button", { name: "+ Add language" }).click();
  await page.locator("#profile-language-0-Name-de").fill("Englisch");
  await page.locator("#profile-language-0-Level-en").fill("fluent (C1)");
  // Untouched fields stay quiet until "Save" shows every error.
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Fix 2 fields before saving.");
  await expect(page.locator("#profile-language-0-Name-en-error")).toHaveText(
    "Language (EN) is required (or remove the row).",
  );
  await expect(page.locator("#profile-language-0-Level-de-error")).toHaveText(
    "Level (DE) is required when the EN level is set.",
  );
  await page.locator("#profile-language-0-Name-en").fill("English");
  await page.locator("#profile-language-0-Level-de").fill("fließend (C1)");
  await page.locator("#profile-EducationFirst").check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  const stored = JSON.parse((await fakeStore(request))["content:profile"]);
  expect(stored.EducationFirst).toBe(true);
  expect(stored.Languages).toHaveLength(1);

  await page.goto("/cv?lang=en");
  const headings = await page.locator("main h2").allTextContents();
  expect(headings.indexOf("Education")).toBeLessThan(headings.indexOf("Experience"));
  expect(headings).toContain("Languages");
  await expect(page.locator("main")).toContainText("English – fluent (C1)");

  await page.goto("/?lang=en");
  const ids = await page.locator("section[id]").evaluateAll((els) => els.map((el) => el.id));
  expect(ids.indexOf("education")).toBeLessThan(ids.indexOf("experience"));
  const nav = await page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link")
    .allTextContents();
  expect(nav.findIndex((t) => t.includes("Education"))).toBeLessThan(
    nav.findIndex((t) => t.includes("Experience")),
  );

  // Back to the seeds so later tests and the visual baselines are unaffected.
  for (const [path, body] of [
    ["/api/admin/profile", profileSeed],
    ["/api/admin/education", educationSeed],
  ] as const) {
    const res = await page.request.put(path, { data: body });
    expect(res.status(), `restore ${path}`).toBe(200);
  }
});

test("an error appearing on blur doesn't move the controls below", async ({ page }) => {
  await login(page);
  await page.goto("/admin/experience");
  const next = page.locator("#job-0-Belonging");
  const before = await next.boundingBox();
  await page.locator("#job-0-Company").fill("");
  await page.locator("#job-0-Company").blur();
  await expect(page.locator("#job-0-Company-error")).toHaveText("Company is required.");
  expect(await next.boundingBox()).toEqual(before);
});

test("entries move between Experience and Education without retyping", async ({
  page,
  request,
}) => {
  await login(page);
  // Start from the seed (an earlier test added an entry).
  const reset = await page.request.put("/api/admin/experience", { data: experienceSeed });
  expect(reset.status()).toBe(200);
  await page.goto("/admin/experience");
  const sgd = experienceSeed.findIndex((job) => job.Company === "SGD");

  // Disabled while there are unsaved edits.
  await page.locator(`#job-0-Company`).fill("Changed");
  const moveButton = page.getByRole("button", { name: "Move SGD to Education" });
  await expect(moveButton).toBeDisabled();
  await page.locator(`#job-0-Company`).fill(experienceSeed[0].Company);
  await moveButton.click();

  const dialog = page.getByRole("dialog", { name: 'Move "SGD" to Education' });
  await expect(dialog).toContainText("Stack (C#)");
  await dialog.getByRole("button", { name: "Move to Education" }).click();
  await expect(dialog.locator("#transfer-Degree-de-error")).toHaveText(
    "German degree / title is required.",
  );
  await dialog.locator("#transfer-Degree-de").fill("Fachinformatiker Anwendungsentwicklung");
  await dialog.locator("#transfer-Degree-en").fill("IT specialist, application development");
  await dialog.getByRole("button", { name: "Move to Education" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status")).toHaveText("Moved SGD to Education.");
  await expect(page.locator(`#job-${sgd}-Company`)).not.toHaveValue("SGD");

  let store = await fakeStore(request);
  const education = JSON.parse(store["content:education"]);
  expect(education).toHaveLength(1);
  expect(education[0]).toMatchObject({
    Institution: "SGD",
    Degree: { de: "Fachinformatiker Anwendungsentwicklung" },
    Certificate: experienceSeed[sgd].EmployeeReferences,
  });
  const experience = JSON.parse(store["content:experience"]);
  expect(experience).toHaveLength(experienceSeed.length - 1);
  expect(experience.some((job: { Company: string }) => job.Company === "SGD")).toBe(false);

  // And back: nothing to ask, the description carries over.
  await page.goto("/admin/education");
  await page.getByRole("button", { name: /Move IT specialist.* to Experience/ }).click();
  const back = page.getByRole("dialog", { name: /to Experience/ });
  await expect(back.locator("input, textarea")).toHaveCount(0);
  await back.getByRole("button", { name: "Move to Experience" }).click();
  await expect(back).toBeHidden();
  await expect(page.getByText("No entries yet.")).toBeVisible();

  store = await fakeStore(request);
  expect(JSON.parse(store["content:education"])).toEqual([]);
  const restored = JSON.parse(store["content:experience"]);
  expect(restored.at(-1)).toEqual({ ...experienceSeed[sgd], Stack: [] });

  const res = await page.request.put("/api/admin/experience", { data: experienceSeed });
  expect(res.status()).toBe(200);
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

test.describe("ordering, delete and collapse", () => {
  test("moving an entry changes the order on the public page", async ({
    page,
    request,
  }) => {
    await login(page);
    await page.goto("/admin/experience");
    const [first, second] = experienceSeed;
    await expect(page.getByRole("button", { name: `Move ${first.Company} up` })).toBeDisabled();

    await page.getByRole("button", { name: `Move ${second.Company} up` }).click();
    await expect(page.locator("#job-0-Company")).toHaveValue(second.Company);
    await expect(page.locator("#job-1-Company")).toHaveValue(first.Company);
    // Now first, its "up" is disabled: focus moves to its "down" button
    // instead of getting lost.
    await expect(page.getByRole("button", { name: `Move ${second.Company} up` })).toBeDisabled();
    await expect(page.getByRole("button", { name: `Move ${second.Company} down` })).toBeFocused();
    // In the middle, focus simply stays on the pressed button.
    await page.getByRole("button", { name: `Move ${first.Company} down` }).click();
    await page.getByRole("button", { name: `Move ${first.Company} up` }).click();
    await expect(page.getByRole("button", { name: `Move ${first.Company} up` })).toBeFocused();
    await expect(page.locator("#job-1-Company")).toHaveValue(first.Company);

    await page.getByRole("button", { name: "Save All" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved.");
    const stored = JSON.parse((await fakeStore(request))["content:experience"]);
    expect(stored.slice(0, 2).map((j: { Company: string }) => j.Company)).toEqual([
      second.Company,
      first.Company,
    ]);

    await page.goto("/#experience");
    const companies = page.locator("#experience").getByText(
      new RegExp(`^(${first.Company}|${second.Company})$`),
    );
    await expect(companies.first()).toHaveText(second.Company);
  });

  test("a deleted entry can be restored with Undo", async ({ page }) => {
    await login(page);
    await page.goto("/admin/projects");
    const victim = projectsSeed[2].Name;
    await page.getByRole("button", { name: `Delete ${victim.trim()}` }).click();
    await expect(page.getByText(`Deleted ${victim.trim()}.`)).toBeVisible();
    await expect(page.getByText("Unsaved changes")).toBeVisible();
    await expect(page.locator(`#project-${projectsSeed.length - 1}-Name`)).toHaveCount(0);

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator("#project-2-Name")).toHaveValue(victim.trim());
    await expect(page.getByText("Unsaved changes")).toBeHidden();
    await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
  });

  test("collapsed cards show a summary and reopen on errors", async ({ page }) => {
    await login(page);
    await page.goto("/admin/projects");
    await page.locator("#project-1-Year").fill("bad");

    await page.getByRole("button", { name: "Collapse all" }).click();
    await expect(page.locator("#project-0-Name")).toHaveCount(0);
    const firstCard = page.getByRole("button", { expanded: false }).first();
    await expect(firstCard).toContainText(projectsSeed[0].Name);
    await expect(firstCard).toContainText(projectsSeed[0].Year);

    await page.getByRole("button", { name: "Save All" }).click();
    await expect(page.locator("#project-1-Year")).toBeFocused();
    await expect(page.getByText("1 error", { exact: true })).toBeVisible();
    await expect(page.locator("#project-0-Name")).toHaveCount(0);

    await page.getByRole("button", { name: "Expand all" }).click();
    await expect(page.locator("#project-0-Name")).toBeVisible();
  });
});

test.describe("dashboard: status and backup", () => {
  test("status shows whether content comes from Redis or the seed", async ({
    page,
    request,
  }) => {
    await request.post(`${FAKE_UPSTASH_URL}/__reset`);
    await login(page);
    const status = page.getByRole("region", { name: "Status" });
    await expect(status).toContainText("Redis connected");
    await expect(status).toContainText(
      `Projects: ${projectsSeed.length} entries, from the seed file data/Projects.json`,
    );
    await expect(status).toContainText("Profile: from the seed file data/Profile.json");

    await page.goto("/admin/projects");
    await page.getByRole("button", { name: "Save All" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved.");
    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(status).toContainText(`Projects: ${projectsSeed.length} entries, from Redis`);
    await expect(status).toContainText("Experience: " + experienceSeed.length + " entries, from the seed file");
  });

  test("session section shows logins, logout and a 24 h idle expiry", async ({
    page,
    request,
  }) => {
    await request.post(`${FAKE_UPSTASH_URL}/__reset`);
    await login(page);
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await login(page);

    const cookie = (await page.context().cookies()).find(
      (c) => c.name === "admin_session",
    );
    const hoursLeft = (cookie!.expires - Date.now() / 1000) / 3600;
    expect(hoursLeft).toBeGreaterThan(23.9);
    expect(hoursLeft).toBeLessThanOrEqual(24);

    const session = page.getByRole("region", { name: "Session" });
    await expect(session).toContainText("Signed in");
    await expect(session).toContainText("if idle");
    await expect(session.locator("dd ul li")).toHaveCount(2);
    await expect(session.getByText("none recorded")).toHaveCount(0);
  });

  test("download a backup, then restore an edited copy", async ({ page, request }) => {
    await login(page);
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download backup" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^portfolio-content-\d{4}-\d{2}-\d{2}\.json$/);
    const backup = JSON.parse(
      (await (await download.createReadStream()).toArray()).join(""),
    );
    expect(backup.version).toBe(3);
    expect(backup.education).toEqual(educationSeed);
    expect(backup.experience).toHaveLength(experienceSeed.length);
    expect(backup.projects).toHaveLength(projectsSeed.length);
    expect(backup.profile).toEqual(profileSeed);

    backup.projects[0].Name = "Restored Portfolio";
    backup.profile.Name = "Restored Person";
    backup.experience = backup.experience.slice(0, 2);
    backup.education = [
      {
        Institution: "Restored University",
        Degree: { de: "B.Sc. Informatik", en: "B.Sc. Computer Science" },
        Period: "2015 - 2018",
        Location: "",
        Description: { de: "", en: "" },
        Link: "",
        Certificate: "",
      },
    ];
    await page.locator('input[type="file"]').setInputFiles({
      name: "edited.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    await expect(
      page.getByText(
        /with 2 experience entries, \d+ projects, 1 education entry and the profile\./,
      ),
    ).toBeVisible();
    await page.getByRole("button", { name: "Restore this backup" }).click();
    await expect(page.getByRole("region", { name: "Backup" }).getByRole("status")).toHaveText(
      "Backup restored. The public pages are updated.",
    );

    const store = await fakeStore(request);
    expect(JSON.parse(store["content:experience"])).toHaveLength(2);
    expect(JSON.parse(store["content:profile"]).Name).toBe("Restored Person");
    expect(JSON.parse(store["content:education"])[0].Institution).toBe(
      "Restored University",
    );
    await expect(page.getByRole("region", { name: "Status" })).toContainText(
      "Experience: 2 entries, from Redis",
    );
    await expect(page.getByRole("region", { name: "Status" })).toContainText(
      "Profile: from Redis",
    );
    await page.goto("/projects");
    await expect(page.getByRole("cell", { name: "Restored Portfolio" })).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Restored Person");
  });

  test("CSP violations on public pages show up in the dashboard and can be cleared", async ({
    page,
    request,
  }) => {
    // A real violation: the browser blocks an injected inline script and
    // posts the report to /api/csp-report on its own.
    await page.goto("/projects?q=private#frag");
    await page.evaluate(() => {
      const s = document.createElement("script");
      s.textContent = "window.__injected = true";
      document.head.appendChild(s);
    });
    await expect
      .poll(async () => (await fakeStore(request))["csp:reports"] ?? "", { timeout: 10_000 })
      .toContain("script-src-elem");
    const stored = (await fakeStore(request))["csp:reports"];
    expect(stored).toContain("/projects");
    expect(stored).not.toContain("private"); // query string dropped
    expect(stored).not.toContain("__injected"); // no script sample

    await login(page);
    const section = page.getByRole("region", { name: "Security policy reports" });
    const list = section.getByRole("list", { name: "CSP violations" });
    await expect(list.getByRole("listitem")).toHaveCount(1);
    await expect(list).toContainText("script-src-elem blocked inline");
    await expect(list).toContainText(/on http:\/\/localhost:\d+\/projects/);

    await section.getByRole("button", { name: "Clear reports" }).click();
    await expect(section.getByRole("status")).toHaveText("Reports cleared.");
    await expect(section).toContainText("No violations reported.");
    expect((await fakeStore(request))["csp:reports"]).toBeUndefined();
  });

  test("a broken backup file is refused before anything is written", async ({
    page,
    request,
  }) => {
    await login(page);
    const before = await fakeStore(request);
    await page.locator('input[type="file"]').setInputFiles({
      name: "broken.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ version: 1, experience: [], projects: [{ ...projectsSeed[0], Year: "2026" }] }),
      ),
    });
    await expect(page.getByRole("region", { name: "Backup" }).getByRole("status")).toHaveText(
      "Cannot restore broken.json: Projects, entry 1, Year: Use the format MM-YYYY, e.g. 03-2026.",
    );
    await expect(page.getByRole("button", { name: "Restore this backup" })).toHaveCount(0);
    expect(await fakeStore(request)).toEqual(before);
  });

  test("changing the password ends other sessions and replaces the old one", async ({
    browser,
    page,
    request,
  }) => {
    const newPassword = "e2e-new-password-123";
    await request.post(`${FAKE_UPSTASH_URL}/__reset`);
    const phone = await browser.newPage();
    try {
      await login(phone);
      await login(page);
      const section = page.getByRole("region", { name: "Password" });
      await expect(section).toContainText("ADMIN_PASSWORD_HASH");

      // Client-side checks, nothing sent yet.
      await section.locator("#password-current").fill("wrong-password");
      await section.locator("#password-new").fill("short");
      await section.locator("#password-confirm").fill("other");
      await section.getByRole("button", { name: "Change password" }).click();
      await expect(section.getByText("Use at least 12 characters.")).toBeVisible();
      await expect(section.getByText("The passwords don't match.")).toBeVisible();

      // Server check of the current password.
      await section.locator("#password-new").fill(newPassword);
      await section.locator("#password-confirm").fill(newPassword);
      await section.getByRole("button", { name: "Change password" }).click();
      await expect(section.getByText("The current password is wrong")).toBeVisible();

      await section.locator("#password-current").fill(E2E_ADMIN_PASSWORD);
      await section.getByRole("button", { name: "Change password" }).click();
      await expect(section.getByRole("status")).toHaveText(
        "Password changed. All other sessions were logged out.",
      );
      await expect(section).toContainText("Set in the admin on");
      expect(JSON.stringify(await fakeStore(request))).not.toContain(newPassword);

      // This browser stays signed in, the other one is out.
      expect((await page.request.get("/api/admin/status")).status()).toBe(200);
      expect((await phone.request.get("/api/admin/status")).status()).toBe(401);

      // Old password no longer works, the new one does.
      await phone.goto("/admin/login");
      await phone.locator('input[type="password"]').fill(E2E_ADMIN_PASSWORD);
      await phone.keyboard.press("Enter");
      await expect(phone).toHaveURL(/\/admin\/login$/);
      await expect(phone.getByText("Wrong password.")).toBeVisible();
      await phone.locator('input[type="password"]').fill(newPassword);
      await phone.keyboard.press("Enter");
      await expect(phone).toHaveURL(/\/admin$/);
    } finally {
      await phone.close();
      // Back to the env password for the following tests and afterAll.
      await request.post(`${FAKE_UPSTASH_URL}/__reset`);
    }
  });

  test("two-factor login: set up, sign in with app and backup code, turn off", async ({
    browser,
    page,
    request,
  }) => {
    await request.post(`${FAKE_UPSTASH_URL}/__reset`);
    const phone = await browser.newPage();
    try {
      await login(phone);
      await login(page);
      const section = page.getByRole("region", { name: "Two-factor login" });
      await expect(section).toContainText("Off.");
      await section.getByRole("button", { name: "Set up two-factor login" }).click();
      const secret = (await section.getByTestId("totp-secret").innerText()).replace(/\s/g, "");
      expect(secret).toMatch(/^[A-Z2-7]{32}$/);
      await expect(section.getByRole("link", { name: "open in authenticator app" })).toHaveAttribute(
        "href",
        new RegExp(`^otpauth://totp/.*secret=${secret}`),
      );
      const qr = section.getByRole("img", { name: "QR code for the authenticator app" });
      await expect(qr).toBeVisible();
      expect(await scanQrCode(qr)).toBe(
        await section.getByRole("link", { name: "open in authenticator app" }).getAttribute("href"),
      );

      await section.getByLabel("Code from the app").fill(
        String((Number(totpCode(secret)) + 5) % 1_000_000).padStart(6, "0"),
      );
      await section.getByRole("button", { name: "Turn on" }).click();
      await expect(section.getByText("That code doesn't match")).toBeVisible();
      await section.getByLabel("Code from the app").fill(totpCode(secret));
      await section.getByRole("button", { name: "Turn on" }).click();
      await expect(section.getByRole("status")).toHaveText(
        "Two-factor login is on. All other sessions were logged out.",
      );
      const codes = await section.getByRole("list", { name: "Backup codes" }).getByRole("listitem").allInnerTexts();
      expect(codes).toHaveLength(10);
      const store = JSON.stringify(await fakeStore(request));
      expect(store).not.toContain(codes[0]);
      await section.getByRole("button", { name: "I saved them" }).click();
      await expect(section).toContainText("10 backup codes left.");
      expect((await phone.request.get("/api/admin/status")).status()).toBe(401);

      // Password alone is no longer enough.
      await phone.goto("/admin/login");
      await phone.locator('input[type="password"]').fill(E2E_ADMIN_PASSWORD);
      await phone.keyboard.press("Enter");
      const codeInput = phone.getByLabel("Code from your authenticator app (or a backup code)");
      await expect(codeInput).toBeFocused();
      await expect(phone).toHaveURL(/\/admin\/login$/);
      await codeInput.fill("ZZZZ-ZZZZ");
      await phone.keyboard.press("Enter");
      await expect(phone.getByText("Wrong or already used code.")).toBeVisible();
      // Next step's code: the current one was used to turn 2FA on.
      await codeInput.fill(totpCode(secret, Date.now() + TOTP_STEP_SECONDS * 1000));
      await phone.keyboard.press("Enter");
      await expect(phone).toHaveURL(/\/admin$/);
      await phone.getByRole("button", { name: "Log out" }).click();
      await expect(phone).toHaveURL(/\/admin\/login$/);

      // Backup code: works once, the dashboard says how many are left.
      await phone.locator('input[type="password"]').fill(E2E_ADMIN_PASSWORD);
      await phone.keyboard.press("Enter");
      await codeInput.fill(codes[0].toLowerCase());
      await phone.keyboard.press("Enter");
      await expect(phone).toHaveURL(/\/admin\?backupCodesLeft=9$/);
      await expect(
        phone.getByRole("region", { name: "Two-factor login" }).getByRole("alert"),
      ).toHaveText("You signed in with a backup code. 9 left.");

      // Turning it off needs password + code.
      const phoneSection = phone.getByRole("region", { name: "Two-factor login" });
      await phoneSection.getByRole("button", { name: "Turn off" }).click();
      await phoneSection.getByLabel("Password").fill(E2E_ADMIN_PASSWORD);
      await phoneSection.getByLabel("Code from the app (or a backup code)").fill(codes[0]);
      await phoneSection.getByRole("button", { name: "Turn off two-factor login" }).click();
      await expect(phoneSection.getByText("That code is not valid")).toBeVisible();
      await phoneSection.getByLabel("Code from the app (or a backup code)").fill(codes[1]);
      await phoneSection.getByRole("button", { name: "Turn off two-factor login" }).click();
      await expect(phoneSection.getByRole("status")).toHaveText("Two-factor login is off.");
      await expect(phoneSection).toContainText("Off.");
      expect((await fakeStore(request))["auth:totp"]).toBeUndefined();
    } finally {
      await phone.close();
      // Back to plain password login for afterAll.
      await request.post(`${FAKE_UPSTASH_URL}/__reset`);
    }
  });
});
