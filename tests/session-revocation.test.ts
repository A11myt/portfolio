import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { mockRequest, mockResponse } from "./helpers/apiMocks";

// In-memory stand-in for the Upstash client; `down` makes every call throw.
const fake = vi.hoisted(() => {
  const store = new Map<string, unknown>();
  const state = { configured: true, down: false };
  const guard = () => {
    if (state.down) throw new Error("redis down");
  };
  const client = {
    get: vi.fn(async (key: string) => {
      guard();
      return store.get(key) ?? null;
    }),
    incr: vi.fn(async (key: string) => {
      guard();
      const next = Number(store.get(key) ?? 0) + 1;
      store.set(key, next);
      return next;
    }),
    set: vi.fn(async (key: string, value: unknown) => {
      guard();
      store.set(key, value);
      return "OK";
    }),
    // Used by the login rate limiter.
    expire: vi.fn(async () => guard()),
    del: vi.fn(async (key: string) => {
      guard();
      store.delete(key);
    }),
  };
  return { store, state, client };
});

vi.mock("@/src/lib/redis", () => ({
  getRedis: () => (fake.state.configured ? fake.client : null),
}));

import {
  LOGIN_HISTORY_LENGTH,
  SESSION_VERSION_KEY,
  getAuthActivity,
  createSessionCookie,
  getSessionTokenFromCookieHeader,
  getSessionVersion,
  revokeAllSessions,
  verifySessionToken,
} from "@/src/lib/auth";
import loginHandler from "@/pages/api/admin/login";
import logoutHandler from "@/pages/api/admin/logout";

async function login(ip = "192.0.2.1") {
  const res = mockResponse();
  await loginHandler(
    mockRequest({
      method: "POST",
      body: { password: "correct horse" },
      remoteAddress: ip,
    }),
    res,
  );
  return res;
}

function cookieOf(res: ReturnType<typeof mockResponse>) {
  return String(res.headers["set-cookie"]).split(";")[0];
}

const tokenOf = (cookie: string) => getSessionTokenFromCookieHeader(cookie);

beforeAll(async () => {
  process.env.SESSION_SECRET = "test-secret-at-least-32-characters-long";
  process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash("correct horse", 4);
});

beforeEach(() => {
  fake.store.clear();
  fake.state.configured = true;
  fake.state.down = false;
});

describe("session versions", () => {
  it("is 0 without Redis and before the first revocation", async () => {
    expect(await getSessionVersion()).toBe(0);
    fake.state.configured = false;
    expect(await getSessionVersion()).toBe(0);
    expect(await revokeAllSessions()).toBe(false);
  });

  it("revoking invalidates sessions issued before, not after", async () => {
    const old = tokenOf((await createSessionCookie(0)).split(";")[0]);
    expect(await verifySessionToken(old)).toBe(true);

    expect(await revokeAllSessions()).toBe(true);
    expect(fake.store.get(SESSION_VERSION_KEY)).toBe(1);
    expect(await verifySessionToken(old)).toBe(false);

    const fresh = tokenOf((await createSessionCookie(1)).split(";")[0]);
    expect(await verifySessionToken(fresh)).toBe(true);
  });

  it("fails closed while Redis is unreachable", async () => {
    const token = tokenOf((await createSessionCookie(0)).split(";")[0]);
    fake.state.down = true;
    expect(await getSessionVersion()).toBeNull();
    expect(await verifySessionToken(token)).toBe(false);
  });
});

describe("login + logout", () => {
  it("logout revokes every session, including other devices", async () => {
    const laptop = cookieOf(await login());
    const phone = cookieOf(await login("192.0.2.2"));
    expect(await verifySessionToken(tokenOf(phone))).toBe(true);

    const res = mockResponse();
    await logoutHandler(mockRequest({ method: "POST", cookie: laptop }), res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ok: true, revoked: true });
    expect(String(res.headers["set-cookie"])).toMatch(/Max-Age=0/);

    expect(await verifySessionToken(tokenOf(laptop))).toBe(false);
    expect(await verifySessionToken(tokenOf(phone))).toBe(false);

    // Logging in again works and carries the new version.
    const again = cookieOf(await login());
    expect(await verifySessionToken(tokenOf(again))).toBe(true);
  });

  it("logout without a valid session only clears the cookie", async () => {
    const session = cookieOf(await login());
    for (const cookie of [undefined, "admin_session=garbage"]) {
      const res = mockResponse();
      await logoutHandler(mockRequest({ method: "POST", cookie }), res);
      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual({ ok: true, revoked: false });
      expect(String(res.headers["set-cookie"])).toMatch(/Max-Age=0/);
    }
    expect(await verifySessionToken(tokenOf(session))).toBe(true);
  });

  it("logout only accepts POST", async () => {
    const session = cookieOf(await login());
    const res = mockResponse();
    await logoutHandler(mockRequest({ method: "GET", cookie: session }), res);
    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe("POST");
    expect(await verifySessionToken(tokenOf(session))).toBe(true);
  });

  it("login answers 503 instead of issuing a session while Redis is down", async () => {
    fake.state.down = true;
    const res = await login("192.0.2.3");
    expect(res.statusCode).toBe(503);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });
});

describe("login/logout history", () => {
  it("records logins (newest first, capped) and the last logout", async () => {
    expect(await getAuthActivity()).toEqual({ logins: [], lastLogout: null });
    for (let i = 0; i < LOGIN_HISTORY_LENGTH + 2; i++) {
      expect((await login(`192.0.2.${10 + i}`)).statusCode).toBe(200);
    }
    const { logins, lastLogout } = await getAuthActivity();
    expect(logins).toHaveLength(LOGIN_HISTORY_LENGTH);
    expect([...logins].sort().reverse()).toEqual(logins);
    expect(lastLogout).toBeNull();

    const session = cookieOf(await login());
    await logoutHandler(
      mockRequest({ method: "POST", cookie: session }),
      mockResponse(),
    );
    expect((await getAuthActivity()).lastLogout).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("an anonymous logout is not recorded", async () => {
    await logoutHandler(mockRequest({ method: "POST" }), mockResponse());
    expect((await getAuthActivity()).lastLogout).toBeNull();
  });

  it("a broken history store never blocks the login", async () => {
    fake.client.set.mockRejectedValueOnce(new Error("set failed"));
    expect((await login("192.0.2.40")).statusCode).toBe(200);
    expect(await getAuthActivity()).toEqual({ logins: [], lastLogout: null });
  });
});
