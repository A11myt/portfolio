import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// No Redis: session version is constant 0, only expiry is under test.
vi.mock("@/src/lib/redis", () => ({ getRedis: () => null }));

import {
  SESSION_ABSOLUTE_SECONDS,
  SESSION_IDLE_SECONDS,
  SESSION_RENEW_AFTER_SECONDS,
  createSessionCookie,
  getSessionTokenFromCookieHeader,
  readSession,
  renewedSessionCookie,
} from "@/src/lib/auth";
import { proxy } from "@/proxy";

const START = new Date("2026-12-01T08:00:00Z");
const tokenOf = (setCookie: string) =>
  getSessionTokenFromCookieHeader(setCookie.split(";")[0]);
const maxAgeOf = (setCookie: string) =>
  Number(/Max-Age=(\d+)/i.exec(setCookie)?.[1]);
const advance = (seconds: number) =>
  vi.setSystemTime(Date.now() + seconds * 1000);

function adminRequest(token: string | undefined, path = "/api/admin/status") {
  return new NextRequest(`http://localhost${path}`, {
    headers: token ? { cookie: `admin_session=${token}` } : {},
  });
}

beforeAll(() => {
  process.env.SESSION_SECRET = "test-secret-at-least-32-characters-long";
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(START);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("idle timeout", () => {
  it("a new session lasts 24 h, cookie and token alike", async () => {
    const cookie = await createSessionCookie();
    expect(maxAgeOf(cookie)).toBe(SESSION_IDLE_SECONDS);
    const session = await readSession(tokenOf(cookie));
    expect(session).toMatchObject({
      loginAt: START.getTime() / 1000,
      expiresAt: START.getTime() / 1000 + SESSION_IDLE_SECONDS,
    });

    advance(SESSION_IDLE_SECONDS - 60);
    expect(await readSession(tokenOf(cookie))).not.toBeNull();
    advance(120);
    expect(await readSession(tokenOf(cookie))).toBeNull();
  });

  it("renewal keeps the login time and pushes the expiry forward", async () => {
    const first = await readSession(tokenOf(await createSessionCookie()));
    expect(await renewedSessionCookie(first!)).toBeNull(); // too fresh

    advance(SESSION_RENEW_AFTER_SECONDS);
    const renewed = await renewedSessionCookie(first!);
    expect(renewed).not.toBeNull();
    const second = await readSession(tokenOf(renewed!));
    expect(second!.loginAt).toBe(first!.loginAt);
    expect(second!.expiresAt).toBe(first!.expiresAt + SESSION_RENEW_AFTER_SECONDS);
  });

  it("never extends past 7 days after the login", async () => {
    let cookie = await createSessionCookie();
    const loginAt = START.getTime() / 1000;
    let endedAt: number | null = null;
    // Active every 12 h for 8 days.
    for (let h = 0; h < 8 * 24; h += 12) {
      advance(12 * 60 * 60);
      const session = await readSession(tokenOf(cookie));
      if (!session) {
        endedAt = Date.now() / 1000;
        break;
      }
      expect(session.expiresAt).toBeLessThanOrEqual(loginAt + SESSION_ABSOLUTE_SECONDS);
      cookie = (await renewedSessionCookie(session)) ?? cookie;
    }
    // Active the whole time, still out exactly at the absolute limit.
    expect(endedAt).toBe(loginAt + SESSION_ABSOLUTE_SECONDS);
  });

  it("tokens without a login claim count from their issue time", async () => {
    const { SignJWT } = await import("jose");
    const legacy = await new SignJWT({ role: "admin", sv: 0 })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("7d")
      .sign(new TextEncoder().encode(process.env.SESSION_SECRET));
    const session = await readSession(legacy);
    expect(session!.loginAt).toBe(session!.issuedAt);
  });
});

describe("proxy", () => {
  it("renews the cookie of an active session after a while", async () => {
    const token = tokenOf(await createSessionCookie());
    const fresh = await proxy(adminRequest(token));
    expect(fresh.status).toBe(200);
    expect(fresh.headers.get("set-cookie")).toBeNull();

    advance(SESSION_RENEW_AFTER_SECONDS + 1);
    const later = await proxy(adminRequest(token));
    const setCookie = later.headers.get("set-cookie");
    expect(setCookie).toMatch(/^admin_session=/);
    expect(maxAgeOf(setCookie!)).toBe(SESSION_IDLE_SECONDS);
  });

  it("rejects an idle session: 401 for the API, redirect for pages", async () => {
    const token = tokenOf(await createSessionCookie());
    advance(SESSION_IDLE_SECONDS + 1);
    expect((await proxy(adminRequest(token))).status).toBe(401);
    const page = await proxy(adminRequest(token, "/admin/projects"));
    expect(page.status).toBe(307);
    expect(page.headers.get("location")).toBe("http://localhost/admin/login");
  });
});
