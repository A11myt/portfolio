// Shared between playwright.config.ts and the specs.
export const PORT = Number(process.env.E2E_PORT ?? 4310);
export const FAKE_UPSTASH_PORT = Number(process.env.FAKE_UPSTASH_PORT ?? PORT + 1);
export const FAKE_UPSTASH_URL = `http://localhost:${FAKE_UPSTASH_PORT}`;
export const FAKE_UPSTASH_TOKEN = "e2e-token";
export const E2E_ADMIN_PASSWORD = "e2e-admin-password";
