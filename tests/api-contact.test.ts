import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockRequest, mockResponse } from "./helpers/apiMocks";
import { RATE_LIMIT_MAX } from "@/src/lib/contact";
import { resetMemoryRateLimit } from "@/src/lib/rateLimit";
import contactHandler from "@/pages/api/contact";

const validBody = {
  name: "Ada",
  email: "ada@example.com",
  message: "Hallo Jason, kurze Frage zu deinem Projekt.",
};

const fetchMock = vi.fn();

beforeEach(() => {
  // No Redis in tests: the route must fall back to the in-memory limiter.
  delete process.env.REDIS_REST_URL;
  delete process.env.REDIS_REST_TOKEN;
  delete process.env.RESEND_API_URL;
  process.env.RESEND_API_KEY = "re_test";
  process.env.CONTACT_TO_EMAIL = "to@example.com";
  process.env.CONTACT_FROM_EMAIL = "Portfolio <from@example.com>";
  resetMemoryRateLimit();
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 });
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function post(body: unknown, ip = "203.0.113.7") {
  return mockRequest({
    method: "POST",
    body,
    headers: { "x-forwarded-for": ip },
  });
}

describe("/api/contact", () => {
  it("405s on GET", async () => {
    const res = mockResponse();
    await contactHandler(mockRequest({ method: "GET" }), res);
    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe("POST");
  });

  it("503s when mail is not configured", async () => {
    delete process.env.RESEND_API_KEY;
    const res = mockResponse();
    await contactHandler(post(validBody), res);
    expect(res.statusCode).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("silently accepts honeypot submissions without sending", async () => {
    const res = mockResponse();
    await contactHandler(post({ ...validBody, website: "spam.example" }), res);
    expect(res.statusCode).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("400s on invalid input", async () => {
    const res = mockResponse();
    await contactHandler(post({ ...validBody, email: "nope" }), res);
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "invalid_email" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends via Resend with reply_to set to the visitor", async () => {
    const res = mockResponse();
    await contactHandler(post(validBody), res);
    expect(res.statusCode).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    const payload = JSON.parse(init.body);
    expect(payload.reply_to).toBe("ada@example.com");
    expect(payload.to).toEqual(["to@example.com"]);
  });

  it("uses RESEND_API_URL when set (e2e fake), without a trailing slash", async () => {
    process.env.RESEND_API_URL = "http://localhost:4312/";
    const res = mockResponse();
    await contactHandler(post(validBody), res);
    expect(res.statusCode).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:4312/emails");
  });

  it("502s when the mail provider fails", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    const res = mockResponse();
    await contactHandler(post(validBody), res);
    expect(res.statusCode).toBe(502);
  });

  it(`429s after ${RATE_LIMIT_MAX} messages from the same client`, async () => {
    for (let i = 0; i < RATE_LIMIT_MAX; i++) {
      const res = mockResponse();
      await contactHandler(post(validBody), res);
      expect(res.statusCode).toBe(200);
    }
    const blocked = mockResponse();
    await contactHandler(post(validBody), blocked);
    expect(blocked.statusCode).toBe(429);

    const otherClient = mockResponse();
    await contactHandler(post(validBody, "198.51.100.1"), otherClient);
    expect(otherClient.statusCode).toBe(200);
  });
});
