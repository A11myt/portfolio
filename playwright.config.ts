import { defineConfig, devices } from "@playwright/test";
import bcrypt from "bcryptjs";
import {
  E2E_ADMIN_PASSWORD,
  E2E_CONTACT_FROM,
  E2E_CONTACT_PUBLIC,
  E2E_CONTACT_TO,
  FAKE_RESEND_API_KEY,
  FAKE_RESEND_PORT,
  FAKE_RESEND_URL,
  FAKE_UPSTASH_PORT,
  FAKE_UPSTASH_TOKEN,
  FAKE_UPSTASH_URL,
  PORT,
} from "./e2e/env";

/**
 * Browser smoke tests against the production build (`npm run build` first).
 * The server gets a throwaway admin password + session secret so the auth
 * flow can be exercised, Redis is replaced by an in-memory fake
 * (`e2e/fake-upstash.mjs`) and Resend by `e2e/fake-resend.mjs`; nothing here
 * touches real Redis, real mail or real secrets.
 *
 * The contact form is switched on via env, but `getStaticProps` only sees
 * that env when `/` is regenerated on the server. `contact.spec.ts` therefore
 * triggers an on-demand revalidation (an admin save of the seed) and runs in
 * its own project after `admin`, so neither spec rewrites the store while the
 * other one checks it.
 *
 * `visual` (screenshot comparison) runs after `contact`, so the homepage it
 * captures is the same on every run.
 */

const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } };

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: ["admin.spec.ts", "contact.spec.ts", "visual.spec.ts"],
      use: desktop,
    },
    { name: "admin", testMatch: "admin.spec.ts", use: desktop },
    {
      name: "contact",
      testMatch: "contact.spec.ts",
      dependencies: ["admin"],
      use: desktop,
    },
    // Screenshot comparison; last, so `/` already shows the contact section
    // (see e2e/visual.spec.ts).
    {
      name: "visual",
      testMatch: "visual.spec.ts",
      dependencies: ["contact"],
      use: desktop,
    },
  ],
  webServer: [
    {
      command: "node e2e/fake-upstash.mjs",
      url: `${FAKE_UPSTASH_URL}/__health`,
      reuseExistingServer: false,
      env: { FAKE_UPSTASH_PORT: String(FAKE_UPSTASH_PORT), FAKE_UPSTASH_TOKEN },
    },
    {
      command: "node e2e/fake-resend.mjs",
      url: `${FAKE_RESEND_URL}/__health`,
      reuseExistingServer: false,
      env: { FAKE_RESEND_PORT: String(FAKE_RESEND_PORT), FAKE_RESEND_API_KEY },
    },
    {
      command: `npx next start -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ADMIN_PASSWORD_HASH: bcrypt.hashSync(E2E_ADMIN_PASSWORD, 4),
        SESSION_SECRET: "e2e-session-secret-at-least-32-characters",
        REDIS_REST_URL: FAKE_UPSTASH_URL,
        REDIS_REST_TOKEN: FAKE_UPSTASH_TOKEN,
        RESEND_API_URL: FAKE_RESEND_URL,
        RESEND_API_KEY: FAKE_RESEND_API_KEY,
        CONTACT_TO_EMAIL: E2E_CONTACT_TO,
        CONTACT_FROM_EMAIL: E2E_CONTACT_FROM,
        CONTACT_PUBLIC_EMAIL: E2E_CONTACT_PUBLIC,
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
