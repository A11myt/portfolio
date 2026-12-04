import { beforeAll, describe, expect, it } from "vitest";
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  createSessionCookie,
  getSessionTokenFromCookieHeader,
  verifySessionToken,
} from "@/src/lib/auth";

beforeAll(() => {
  process.env.SESSION_SECRET = "test-secret-at-least-32-characters-long";
});

describe("session cookies", () => {
  it("round-trips a freshly issued session", async () => {
    const setCookie = await createSessionCookie();
    expect(setCookie).toMatch(new RegExp(`^${SESSION_COOKIE_NAME}=`));
    expect(setCookie).toMatch(/HttpOnly/i);

    const token = getSessionTokenFromCookieHeader(
      `other=1; ${setCookie.split(";")[0]}`,
    );
    expect(token).toBeTruthy();
    expect(await verifySessionToken(token)).toBe(true);
  });

  it("rejects missing, garbage and foreign-signed tokens", async () => {
    expect(await verifySessionToken(undefined)).toBe(false);
    expect(await verifySessionToken("not-a-jwt")).toBe(false);

    const token = getSessionTokenFromCookieHeader(
      (await createSessionCookie()).split(";")[0],
    );
    process.env.SESSION_SECRET = "a-different-secret-also-long-enough!!";
    expect(await verifySessionToken(token)).toBe(false);
  });

  it("clears the cookie with Max-Age=0", () => {
    expect(clearSessionCookie()).toMatch(/Max-Age=0/);
  });

  it("returns undefined when no cookie header is present", () => {
    expect(getSessionTokenFromCookieHeader(undefined)).toBeUndefined();
    expect(getSessionTokenFromCookieHeader("foo=bar")).toBeUndefined();
  });
});
