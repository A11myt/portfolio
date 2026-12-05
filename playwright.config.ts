import { defineConfig, devices } from "@playwright/test";
import bcrypt from "bcryptjs";
import {
  E2E_ADMIN_PASSWORD,
  FAKE_UPSTASH_PORT,
  FAKE_UPSTASH_TOKEN,
  FAKE_UPSTASH_URL,
  PORT,
} from "./e2e/env";

/**
 * Browser smoke tests against the production build (`npm run build` first).
 * The server gets a throwaway admin password + session secret so the auth
 * flow can be exercised, and Redis is replaced by an in-memory fake
 * (`e2e/fake-upstash.mjs`); nothing here touches real Redis or real secrets.
 */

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
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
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
      command: `npx next start -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ADMIN_PASSWORD_HASH: bcrypt.hashSync(E2E_ADMIN_PASSWORD, 4),
        SESSION_SECRET: "e2e-session-secret-at-least-32-characters",
        REDIS_REST_URL: FAKE_UPSTASH_URL,
        REDIS_REST_TOKEN: FAKE_UPSTASH_TOKEN,
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
