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
  getSessionTokenFromCookieHeader,
  verifySessionToken,
} from "@/src/lib/auth";
import {
  PASSWORD_KEY,
  getPasswordStatus,
  verifyAdminPassword,
} from "@/src/lib/password";
import { newPasswordError } from "@/src/lib/passwordRules";
import loginHandler from "@/pages/api/admin/login";
import passwordHandler, {
  PASSWORD_CHANGE_RATE_LIMIT,
} from "@/pages/api/admin/password";

const ENV_PASSWORD = "correct horse";
const NEW_PASSWORD = "battery staple 42";

async function login(password = ENV_PASSWORD, ip = "192.0.2.1") {
  const res = mockResponse();
  await loginHandler(
    mockRequest({ method: "POST", body: { password }, remoteAddress: ip }),
    res,
  );
  return res;
}

const cookieOf = (res: ReturnType<typeof mockResponse>) =>
  String(res.headers["set-cookie"]).split(";")[0];
const tokenOf = (cookie: string) => getSessionTokenFromCookieHeader(cookie);

async function change(
  cookie: string | undefined,
  body: unknown,
  ip = "192.0.2.50",
) {
  const res = mockResponse();
  await passwordHandler(
    mockRequest({ method: "POST", cookie, body, remoteAddress: ip }),
    res,
  );
  return res;
}

beforeAll(async () => {
  process.env.SESSION_SECRET = "test-secret-at-least-32-characters-long";
  process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash(ENV_PASSWORD, 4);
});

beforeEach(() => {
  fake.store.clear();
  fake.state.configured = true;
  fake.state.down = false;
});

describe("newPasswordError", () => {
  it("accepts 12+ characters without outer spaces", () => {
    expect(newPasswordError("abcdefghijkl")).toBeNull();
    expect(newPasswordError("with inner spaces")).toBeNull();
  });

  it("refuses short, too long and padded passwords", () => {
    expect(newPasswordError("short")).toMatch(/at least 12/);
    // 12 code points, but emoji count as one character each.
    expect(newPasswordError("🔑".repeat(11))).toMatch(/at least 12/);
    expect(newPasswordError("a".repeat(73))).toMatch(/72 bytes/);
    expect(newPasswordError("ä".repeat(37))).toMatch(/72 bytes/); // 74 bytes
    expect(newPasswordError(" leading-space-pw")).toMatch(/spaces/);
  });
});

describe("password source", () => {
  it("uses ADMIN_PASSWORD_HASH until a password is set in Redis", async () => {
    expect(await getPasswordStatus()).toEqual({ source: "env" });
    expect(await verifyAdminPassword(ENV_PASSWORD)).toBe("ok");
    expect(await verifyAdminPassword("wrong")).toBe("invalid");
  });

  it("fails closed while Redis is unreachable", async () => {
    fake.state.down = true;
    expect(await verifyAdminPassword(ENV_PASSWORD)).toBe("unavailable");
    expect(await getPasswordStatus()).toEqual({ source: "unknown" });
    const res = await login(ENV_PASSWORD, "192.0.2.9");
    expect(res.statusCode).toBe(503);
  });

  it("ignores a malformed stored value", async () => {
    fake.store.set(PASSWORD_KEY, { hash: "" });
    expect(await verifyAdminPassword(ENV_PASSWORD)).toBe("ok");
  });
});

describe("POST /api/admin/password", () => {
  it("changes the password, ends other sessions and keeps this one", async () => {
    const laptop = cookieOf(await login());
    const phone = cookieOf(await login(ENV_PASSWORD, "192.0.2.2"));

    const res = await change(laptop, {
      currentPassword: ENV_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ok: true, revoked: true });

    // The stored value never contains the plain password.
    const stored = fake.store.get(PASSWORD_KEY) as { hash: string };
    expect(JSON.stringify(stored)).not.toContain(NEW_PASSWORD);
    expect(await getPasswordStatus()).toMatchObject({ source: "redis" });

    expect(await verifySessionToken(tokenOf(laptop))).toBe(false);
    expect(await verifySessionToken(tokenOf(phone))).toBe(false);
    const renewed = cookieOf(res);
    expect(await verifySessionToken(tokenOf(renewed))).toBe(true);

    expect((await login(ENV_PASSWORD, "192.0.2.3")).statusCode).toBe(401);
    expect((await login(NEW_PASSWORD, "192.0.2.3")).statusCode).toBe(200);
  }, 20_000);

  it("deleting the Redis key brings back the env password", async () => {
    const session = cookieOf(await login());
    await change(session, {
      currentPassword: ENV_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    fake.store.delete(PASSWORD_KEY);
    expect((await login(ENV_PASSWORD, "192.0.2.4")).statusCode).toBe(200);
  }, 20_000);

  it("refuses a wrong current password with 403 and a field", async () => {
    const session = cookieOf(await login());
    const res = await change(session, {
      currentPassword: "nope",
      newPassword: NEW_PASSWORD,
    });
    expect(res.statusCode).toBe(403);
    expect(res.body).toMatchObject({ field: "currentPassword" });
    expect(fake.store.has(PASSWORD_KEY)).toBe(false);
    expect(await verifySessionToken(tokenOf(session))).toBe(true);
  });

  it("applies the password rules and refuses the same password", async () => {
    const session = cookieOf(await login());
    const short = await change(session, {
      currentPassword: ENV_PASSWORD,
      newPassword: "short",
    });
    expect(short.statusCode).toBe(400);
    expect(short.body).toMatchObject({ field: "newPassword" });

    process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash(NEW_PASSWORD, 4);
    try {
      const same = await change(cookieOf(await login(NEW_PASSWORD)), {
        currentPassword: NEW_PASSWORD,
        newPassword: NEW_PASSWORD,
      });
      expect(same.statusCode).toBe(400);
      expect(same.body).toMatchObject({ field: "newPassword" });
    } finally {
      process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash(ENV_PASSWORD, 4);
    }

    const bad = await change(session, { currentPassword: 1 });
    expect(bad.statusCode).toBe(400);
  });

  it("needs a session, POST and Redis", async () => {
    const body = { currentPassword: ENV_PASSWORD, newPassword: NEW_PASSWORD };
    expect((await change(undefined, body)).statusCode).toBe(401);

    const session = cookieOf(await login());
    const get = mockResponse();
    await passwordHandler(mockRequest({ method: "GET", cookie: session }), get);
    expect(get.statusCode).toBe(405);

    fake.state.configured = false;
    const noRedis = cookieOf(await login());
    expect((await change(noRedis, body)).statusCode).toBe(409);
  });

  it("is rate-limited per IP", async () => {
    const session = cookieOf(await login());
    const body = { currentPassword: "wrong", newPassword: NEW_PASSWORD };
    for (let i = 0; i < PASSWORD_CHANGE_RATE_LIMIT.max; i++) {
      expect((await change(session, body, "192.0.2.60")).statusCode).toBe(403);
    }
    const blocked = await change(session, body, "192.0.2.60");
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["retry-after"]).toBe(
      String(PASSWORD_CHANGE_RATE_LIMIT.windowSeconds),
    );
  });
});
