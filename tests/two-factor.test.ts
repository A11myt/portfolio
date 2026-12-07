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
    del: vi.fn(async (...keys: string[]) => {
      guard();
      keys.forEach((k) => store.delete(k));
    }),
  };
  return { store, state, client };
});

vi.mock("@/src/lib/redis", () => ({
  getRedis: () => (fake.state.configured ? fake.client : null),
}));

import { getSessionTokenFromCookieHeader, verifySessionToken } from "@/src/lib/auth";
import {
  base32Decode,
  base32Encode,
  generateBackupCodes,
  hashBackupCode,
  hotp,
  otpauthUri,
  totpCode,
  TOTP_STEP_SECONDS,
  verifyTotp,
} from "@/src/lib/totp";
import { TOTP_KEY, TOTP_PENDING_KEY, type TwoFactorRecord } from "@/src/lib/twoFactor";
import loginHandler from "@/pages/api/admin/login";
import twoFactorHandler, { TWO_FACTOR_RATE_LIMIT } from "@/pages/api/admin/two-factor";

const PASSWORD = "correct horse";
// RFC 6238 appendix B seed ("12345678901234567890") in base32.
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

let ipCounter = 0;
const nextIp = () => `198.51.100.${++ipCounter}`;

async function login(body: Record<string, unknown>, ip = nextIp()) {
  const res = mockResponse();
  await loginHandler(mockRequest({ method: "POST", body, remoteAddress: ip }), res);
  return res;
}

const cookieOf = (res: ReturnType<typeof mockResponse>) =>
  String(res.headers["set-cookie"]).split(";")[0];

async function call(
  cookie: string | undefined,
  body?: unknown,
  ip = "203.0.113.7",
) {
  const res = mockResponse();
  await twoFactorHandler(
    mockRequest({ method: body ? "POST" : "GET", cookie, body, remoteAddress: ip }),
    res,
  );
  return res;
}

async function signedIn() {
  const res = await login({ password: PASSWORD });
  expect(res.statusCode).toBe(200);
  return cookieOf(res);
}

/** Runs setup + enable; returns the secret and the plain backup codes. */
async function turnOn(cookie: string) {
  const setup = await call(cookie, { action: "setup" });
  expect(setup.statusCode).toBe(200);
  const { secret } = setup.body as { secret: string };
  const enable = await call(cookie, { action: "enable", code: totpCode(secret) });
  expect(enable.statusCode).toBe(200);
  const body = enable.body as { backupCodes: string[] };
  return { secret, backupCodes: body.backupCodes, cookie: cookieOf(enable) };
}

const stored = () => fake.store.get(TOTP_KEY) as TwoFactorRecord | undefined;

beforeAll(async () => {
  process.env.SESSION_SECRET = "test-secret-at-least-32-characters-long";
  process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash(PASSWORD, 4);
});

beforeEach(() => {
  fake.store.clear();
  fake.state.configured = true;
  fake.state.down = false;
});

describe("TOTP helpers", () => {
  it("matches the RFC 6238 SHA-1 test vectors (last 6 digits)", () => {
    for (const [seconds, code] of [
      [59, "287082"],
      [1111111109, "081804"],
      [1234567890, "005924"],
      [2000000000, "279037"],
    ] as const) {
      expect(totpCode(RFC_SECRET, seconds * 1000)).toBe(code);
    }
  });

  it("matches the RFC 4226 HOTP vectors", () => {
    const key = Buffer.from("12345678901234567890");
    expect(hotp(key, 0)).toBe("755224");
    expect(hotp(key, 9)).toBe("520489");
  });

  it("round-trips base32 and rejects invalid input", () => {
    const bytes = Buffer.from("12345678901234567890");
    expect(base32Encode(bytes)).toBe(RFC_SECRET);
    expect(base32Decode(RFC_SECRET.toLowerCase())).toEqual(bytes);
    expect(base32Decode("gezd gnbv")).toEqual(base32Decode("GEZDGNBV"));
    expect(base32Decode("not base32!")).toBeNull();
  });

  it("accepts one step of clock drift and refuses replays", () => {
    const now = 1234567890 * 1000;
    const step = TOTP_STEP_SECONDS * 1000;
    const counter = verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, now), now);
    expect(counter).toBe(Math.floor(1234567890 / TOTP_STEP_SECONDS));
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, now - step), now)).toBe(counter! - 1);
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, now + step), now)).toBe(counter! + 1);
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, now - 2 * step), now)).toBeNull();
    // Same code again once its step was used.
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, now), now, counter!)).toBeNull();
    expect(verifyTotp(RFC_SECRET, "12345", now)).toBeNull();
    expect(verifyTotp(RFC_SECRET, "abcdef", now)).toBeNull();
    // Spaces from a copied "005 924" are fine.
    expect(verifyTotp(RFC_SECRET, "005 924", now)).toBe(counter);
  });

  it("builds an otpauth link authenticator apps understand", () => {
    const uri = otpauthUri(RFC_SECRET, "admin", "Portfolio Admin");
    expect(uri).toMatch(/^otpauth:\/\/totp\/Portfolio%20Admin%3Aadmin\?/);
    const params = new URL(uri).searchParams;
    expect(params.get("secret")).toBe(RFC_SECRET);
    expect(params.get("issuer")).toBe("Portfolio Admin");
    expect(params.get("digits")).toBe("6");
    expect(params.get("period")).toBe("30");
  });

  it("generates distinct, readable backup codes and hashes them loosely", () => {
    const codes = generateBackupCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
    expect(hashBackupCode("k7qm 3xrp")).toBe(hashBackupCode("K7QM-3XRP"));
    expect(hashBackupCode("K7QM-3XRP")).not.toContain("K7QM");
  });
});

describe("/api/admin/two-factor", () => {
  it("needs a session", async () => {
    expect((await call(undefined)).statusCode).toBe(401);
    expect((await call(undefined, { action: "setup" })).statusCode).toBe(401);
  });

  it("is off by default and refuses to enable without a setup", async () => {
    const cookie = await signedIn();
    expect((await call(cookie)).body).toEqual({ status: { state: "off" } });
    const res = await call(cookie, { action: "enable", code: "123456" });
    expect(res.statusCode).toBe(409);
    expect(res.body).toMatchObject({ field: "code" });
  });

  it("enables only with a matching code and stores no plain secrets", async () => {
    const cookie = await signedIn();
    const setup = await call(cookie, { action: "setup" });
    const { secret, uri } = setup.body as { secret: string; uri: string };
    expect(uri).toContain(secret);
    expect(fake.store.get(TOTP_PENDING_KEY)).toMatchObject({ secret });
    expect(fake.client.set).toHaveBeenCalledWith(
      TOTP_PENDING_KEY,
      expect.anything(),
      { ex: 600 },
    );

    const wrongCode = String((Number(totpCode(secret)) + 1) % 1_000_000).padStart(6, "0");
    const wrong = await call(cookie, { action: "enable", code: wrongCode });
    expect(wrong.statusCode).toBe(403);
    expect(stored()).toBeUndefined();

    const ok = await call(cookie, { action: "enable", code: totpCode(secret) });
    expect(ok.statusCode).toBe(200);
    const { backupCodes, status, revoked } = ok.body as {
      backupCodes: string[];
      status: unknown;
      revoked: boolean;
    };
    expect(backupCodes).toHaveLength(10);
    expect(revoked).toBe(true);
    expect(status).toMatchObject({ state: "on", backupCodesLeft: 10 });
    expect(fake.store.has(TOTP_PENDING_KEY)).toBe(false);
    const json = JSON.stringify(stored());
    for (const c of backupCodes) expect(json).not.toContain(c);

    // Other sessions end, this one gets a fresh cookie.
    expect(await verifySessionToken(getSessionTokenFromCookieHeader(cookie))).toBe(false);
    expect(
      await verifySessionToken(getSessionTokenFromCookieHeader(cookieOf(ok))),
    ).toBe(true);
    expect((await call(cookieOf(ok), { action: "setup" })).statusCode).toBe(409);
  });

  it("regenerates backup codes with a valid code", async () => {
    const { backupCodes, cookie } = await turnOn(await signedIn());
    const bad = await call(cookie, { action: "regenerate", code: "ZZZZ-ZZZZ" });
    expect(bad.statusCode).toBe(403);
    const res = await call(cookie, { action: "regenerate", code: backupCodes[0] });
    expect(res.statusCode).toBe(200);
    const fresh = (res.body as { backupCodes: string[] }).backupCodes;
    expect(fresh).toHaveLength(10);
    expect(stored()!.backupCodes).toEqual(fresh.map(hashBackupCode));
    // The old codes are gone.
    expect((await login({ password: PASSWORD, code: backupCodes[1] })).statusCode).toBe(401);
  });

  it("turns off only with password and code", async () => {
    const { backupCodes, cookie } = await turnOn(await signedIn());
    const noPw = await call(cookie, { action: "disable", password: "nope", code: backupCodes[0] });
    expect(noPw.statusCode).toBe(403);
    expect(noPw.body).toMatchObject({ field: "password" });
    const noCode = await call(cookie, { action: "disable", password: PASSWORD, code: "ABCD-EFGH" });
    expect(noCode.statusCode).toBe(403);
    expect(noCode.body).toMatchObject({ field: "code" });
    expect(stored()).toBeDefined();

    const ok = await call(cookie, { action: "disable", password: PASSWORD, code: backupCodes[0] });
    expect(ok.statusCode).toBe(200);
    expect(ok.body).toEqual({ status: { state: "off" } });
    expect(stored()).toBeUndefined();
    expect((await login({ password: PASSWORD })).statusCode).toBe(200);
  });

  it("is rate-limited per IP", async () => {
    const cookie = await signedIn();
    const ip = "203.0.113.99";
    for (let i = 0; i < TWO_FACTOR_RATE_LIMIT.max; i++) {
      await call(cookie, { action: "enable", code: "000000" }, ip);
    }
    const res = await call(cookie, { action: "enable", code: "000000" }, ip);
    expect(res.statusCode).toBe(429);
  });

  it("explains that it needs Redis", async () => {
    const cookie = await signedIn();
    fake.state.configured = false;
    expect((await call(cookie)).body).toEqual({ status: { state: "off" } });
    expect((await call(cookie, { action: "setup" })).statusCode).toBe(409);
  });
});

describe("login with two-factor on", () => {
  it("asks for the code after the right password, not after a wrong one", async () => {
    await turnOn(await signedIn());
    const wrongPw = await login({ password: "wrong" });
    expect(wrongPw.statusCode).toBe(401);
    expect(wrongPw.body).not.toHaveProperty("twoFactor");

    const noCode = await login({ password: PASSWORD });
    expect(noCode.statusCode).toBe(401);
    expect(noCode.body).toEqual({ error: "Two-factor code required", twoFactor: true });
    expect(noCode.headers["set-cookie"]).toBeUndefined();

    const badCode = await login({ password: PASSWORD, code: "12345" });
    expect(badCode.statusCode).toBe(401);
    expect(badCode.body).toMatchObject({ twoFactor: true });
  });

  it("accepts an app code once (no replay)", async () => {
    const { secret } = await turnOn(await signedIn());
    // The enable step already used the current step; the next one is new.
    const later = Date.now() + TOTP_STEP_SECONDS * 1000;
    const code = totpCode(secret, later);
    vi.useFakeTimers({ now: later, toFake: ["Date"] });
    try {
      const ok = await login({ password: PASSWORD, code });
      expect(ok.statusCode).toBe(200);
      expect(ok.body).toEqual({ ok: true });
      expect((await login({ password: PASSWORD, code })).statusCode).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses the code that was used to turn 2FA on", async () => {
    const { secret } = await turnOn(await signedIn());
    expect((await login({ password: PASSWORD, code: totpCode(secret) })).statusCode).toBe(401);
  });

  it("accepts each backup code once and reports how many are left", async () => {
    const { backupCodes } = await turnOn(await signedIn());
    const typed = backupCodes[3].toLowerCase().replace("-", " ");
    const ok = await login({ password: PASSWORD, code: typed });
    expect(ok.statusCode).toBe(200);
    expect(ok.body).toEqual({ ok: true, backupCodesLeft: 9 });
    expect((await login({ password: PASSWORD, code: backupCodes[3] })).statusCode).toBe(401);
    expect(stored()!.backupCodes).toHaveLength(9);
  });

  it("fails closed while Redis is unreachable", async () => {
    await turnOn(await signedIn());
    fake.state.down = true;
    expect((await login({ password: PASSWORD, code: "123456" })).statusCode).toBe(503);
  });

  it("ignores a malformed stored record", async () => {
    fake.store.set(TOTP_KEY, { secret: "" });
    expect((await login({ password: PASSWORD })).statusCode).toBe(200);
  });
});
