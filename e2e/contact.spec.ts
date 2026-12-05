import { APIRequestContext, expect, Page, test } from "@playwright/test";
import experienceSeed from "../data/Experience.json";
import {
  E2E_ADMIN_PASSWORD,
  E2E_CONTACT_FROM,
  E2E_CONTACT_PUBLIC,
  E2E_CONTACT_TO,
  FAKE_RESEND_URL,
  FAKE_UPSTASH_URL,
} from "./env";
import { trackConsoleErrors, waitForHydration } from "./helpers";

// Runs in its own Playwright project after `admin` (see playwright.config.ts).
// The fake Resend inbox is shared, so the tests here run one after another.
test.describe.configure({ mode: "serial" });

type SentMail = {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
};

async function sentMails(request: APIRequestContext): Promise<SentMail[]> {
  return (await request.get(`${FAKE_RESEND_URL}/__sent`)).json();
}

// Every test gets its own client IP, so the rate limit (5/h per hashed IP,
// kept in the fake Redis) never carries over between tests.
let ipCounter = 0;
async function openContact(page: Page) {
  ipCounter += 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `198.51.100.${ipCounter}` });
  await page.goto("/#contact");
  const section = page.locator("section#contact");
  await expect(section).toBeVisible();
  return section;
}

async function fillForm(page: Page, message = "Hallo Jason, ich habe eine Frage zu deinem Projekt.") {
  const section = page.locator("section#contact");
  await section.getByLabel("Name").fill("Ada Lovelace");
  await section.getByLabel("E-Mail").fill("ada@example.com");
  await section.getByLabel("Nachricht").fill(message);
}

test.beforeAll(async ({ browser, request }) => {
  await request.post(`${FAKE_RESEND_URL}/__reset`);
  // The build doesn't know the contact env; an admin save regenerates `/`
  // on the server (which has it), so the form shows up.
  const page = await browser.newPage();
  const login = await page.request.post("/api/admin/login", {
    data: { password: E2E_ADMIN_PASSWORD },
  });
  expect(login.status()).toBe(200);
  const save = await page.request.put("/api/admin/experience", { data: experienceSeed });
  expect(save.status()).toBe(200);
  await page.close();
});

test.afterEach(async ({ request }) => {
  await request.post(`${FAKE_RESEND_URL}/__reset`);
});

test.afterAll(async ({ request }) => {
  await request.post(`${FAKE_UPSTASH_URL}/__reset`);
});

test("shows the form, the mailto link and the nav entry", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const section = await openContact(page);
  await expect(section.getByRole("button", { name: "Senden" })).toBeVisible();
  await expect(section.getByRole("link", { name: new RegExp(E2E_CONTACT_PUBLIC) })).toHaveAttribute(
    "href",
    `mailto:${E2E_CONTACT_PUBLIC}`,
  );
  await expect(
    page.getByRole("navigation", { name: "Abschnitte" }).getByRole("link", { name: "Kontakt" }),
  ).toBeVisible();
  // The honeypot must stay invisible to people.
  await expect(section.locator('input[name="website"]')).toBeHidden();
  await waitForHydration(page);
  expect(errors).toEqual([]);
});

test("sends a message via Resend and clears the form", async ({ page, request }) => {
  const errors = trackConsoleErrors(page);
  const section = await openContact(page);
  await fillForm(page);
  await section.getByRole("button", { name: "Senden" }).click();

  await expect(section.getByRole("status")).toHaveText("Danke! Deine Nachricht ist angekommen.");
  await expect(section.getByLabel("Name")).toHaveValue("");

  const mails = await sentMails(request);
  expect(mails).toHaveLength(1);
  expect(mails[0]).toMatchObject({
    from: E2E_CONTACT_FROM,
    to: [E2E_CONTACT_TO],
    reply_to: "ada@example.com",
    subject: "Portfolio-Kontakt: Ada Lovelace",
  });
  expect(mails[0].text).toContain("ich habe eine Frage zu deinem Projekt.");
  expect(errors).toEqual([]);
});

test("English UI after switching the language", async ({ page, request }) => {
  await openContact(page);
  await page.getByRole("button", { name: "Switch to English" }).click();
  const section = page.locator("section#contact");
  await section.getByLabel("Name").fill("Ada");
  await section.getByLabel("Email").fill("ada@example.com");
  await section.getByLabel("Message").fill("Hi Jason, quick question about your work.");
  await section.getByRole("button", { name: "Send" }).click();
  await expect(section.getByRole("status")).toHaveText("Thanks! Your message has been delivered.");
  expect(await sentMails(request)).toHaveLength(1);
});

test("honeypot: bots get a success message, but no mail is sent", async ({ page, request }) => {
  const section = await openContact(page);
  await fillForm(page);
  await section.locator('input[name="website"]').evaluate((el: HTMLInputElement) => {
    el.value = "https://spam.example";
  });
  await section.getByRole("button", { name: "Senden" }).click();
  await expect(section.getByRole("status")).toHaveText("Danke! Deine Nachricht ist angekommen.");
  expect(await sentMails(request)).toEqual([]);
});

test("rate limit: the 6th message within an hour is refused", async ({ page, request }) => {
  const section = await openContact(page);
  const status = section.getByRole("status");
  for (let i = 1; i <= 5; i++) {
    await fillForm(page, `Nachricht Nummer ${i} zum Testen des Limits.`);
    await section.getByRole("button", { name: "Senden" }).click();
    // The status text stays from the previous round, so wait for the form
    // reset (only happens on success) before checking it.
    await expect(section.getByLabel("Name")).toHaveValue("");
    await expect(status).toHaveText("Danke! Deine Nachricht ist angekommen.");
  }
  await fillForm(page, "Die sechste Nachricht sollte geblockt werden.");
  await section.getByRole("button", { name: "Senden" }).click();
  await expect(status).toHaveText("Zu viele Nachrichten. Bitte versuch es später erneut.");
  // Kept what the visitor typed, so nothing is lost.
  await expect(section.getByLabel("Nachricht")).toHaveValue("Die sechste Nachricht sollte geblockt werden.");
  expect(await sentMails(request)).toHaveLength(5);

  // Another client is not affected.
  const other = await request.post("/api/contact", {
    headers: { "x-forwarded-for": "203.0.113.250" },
    data: { name: "Bob", email: "bob@example.com", message: "Ein anderer Client darf noch." },
  });
  expect(other.status()).toBe(200);
});

test("provider failure shows an error and keeps the input", async ({ page, request }) => {
  await request.post(`${FAKE_RESEND_URL}/__fail?status=500`);
  const section = await openContact(page);
  await fillForm(page);
  await section.getByRole("button", { name: "Senden" }).click();
  await expect(section.getByRole("status")).toHaveText(
    "Senden fehlgeschlagen. Bitte versuch es später oder schreib mir direkt per E-Mail.",
  );
  await expect(section.getByLabel("Name")).toHaveValue("Ada Lovelace");
});

test("server rejects invalid input that bypasses the browser checks", async ({ request }) => {
  const res = await request.post("/api/contact", {
    headers: { "x-forwarded-for": "203.0.113.251" },
    data: { name: "Eve", email: "not-an-email", message: "Das ist lang genug." },
  });
  expect(res.status()).toBe(400);
  expect(await res.json()).toEqual({ error: "invalid_email" });
  expect(await sentMails(request)).toEqual([]);
});
