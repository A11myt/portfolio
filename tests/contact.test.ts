import { describe, expect, it } from "vitest";
import { getClientIp, validateContactMessage } from "@/src/lib/contact";

const valid = {
  name: "  Ada  ",
  email: " ada@example.com ",
  message: "Hallo, ich habe ein Projekt.",
};

describe("validateContactMessage", () => {
  it("accepts and trims a valid message", () => {
    expect(validateContactMessage(valid)).toEqual({
      ok: true,
      value: {
        name: "Ada",
        email: "ada@example.com",
        message: "Hallo, ich habe ein Projekt.",
      },
    });
  });

  it("rejects missing or non-string fields", () => {
    expect(validateContactMessage(undefined)).toMatchObject({ ok: false });
    expect(validateContactMessage({ ...valid, name: 1 })).toMatchObject({
      ok: false,
      error: "missing_fields",
    });
  });

  it("rejects bad email, empty name, short/long message", () => {
    expect(validateContactMessage({ ...valid, email: "nope" })).toMatchObject({
      error: "invalid_email",
    });
    expect(validateContactMessage({ ...valid, name: "   " })).toMatchObject({
      error: "invalid_name",
    });
    expect(validateContactMessage({ ...valid, message: "hi" })).toMatchObject({
      error: "invalid_message",
    });
    expect(
      validateContactMessage({ ...valid, message: "x".repeat(5001) }),
    ).toMatchObject({ error: "invalid_message" });
  });

  it("rejects header injection in name/email", () => {
    expect(
      validateContactMessage({ ...valid, name: "Ada\r\nBcc: x@y.z" }),
    ).toMatchObject({ ok: false });
    expect(
      validateContactMessage({ ...valid, email: "a@b.c\nBcc: x@y.z" }),
    ).toMatchObject({ ok: false });
  });
});

describe("getClientIp", () => {
  it("prefers the first x-forwarded-for hop", () => {
    expect(getClientIp("1.2.3.4, 10.0.0.1", "127.0.0.1")).toBe("1.2.3.4");
    expect(getClientIp(["5.6.7.8"], undefined)).toBe("5.6.7.8");
  });
  it("falls back to the socket address, then 'unknown'", () => {
    expect(getClientIp(undefined, "127.0.0.1")).toBe("127.0.0.1");
    expect(getClientIp("", undefined)).toBe("unknown");
  });
});
