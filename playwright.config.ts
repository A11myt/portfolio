import { defineConfig, devices } from "@playwright/test";
import bcrypt from "bcryptjs";

/**
 * Browser smoke tests against the production build (`npm run build` first).
 * The server gets a throwaway admin password + session secret so the auth
 * flow can be exercised; nothing here touches real Redis or real secrets.
 */
const PORT = Number(process.env.E2E_PORT ?? 4310);
export const E2E_ADMIN_PASSWORD = "e2e-admin-password";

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
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      ADMIN_PASSWORD_HASH: bcrypt.hashSync(E2E_ADMIN_PASSWORD, 4),
      SESSION_SECRET: "e2e-session-secret-at-least-32-characters",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
