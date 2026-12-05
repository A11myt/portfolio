import { beforeEach, describe, expect, it } from "vitest";
import {
  clearRateLimit,
  hitRateLimit,
  memoryRateLimit,
  rateLimitKey,
  resetMemoryRateLimit,
} from "@/src/lib/rateLimit";

const policy = { name: "test", max: 3, windowSeconds: 60 };

beforeEach(() => {
  delete process.env.REDIS_REST_URL;
  delete process.env.REDIS_REST_TOKEN;
  resetMemoryRateLimit();
});

describe("memoryRateLimit", () => {
  it("allows up to the max within a window, then blocks", () => {
    for (let i = 0; i < 5; i++) {
      expect(memoryRateLimit("k", 5, 1000, 0)).toBe(true);
    }
    expect(memoryRateLimit("k", 5, 1000, 0)).toBe(false);
    expect(memoryRateLimit("other", 5, 1000, 0)).toBe(true);
  });

  it("resets after the window", () => {
    for (let i = 0; i <= 5; i++) memoryRateLimit("k", 5, 1000, 0);
    expect(memoryRateLimit("k", 5, 1000, 500)).toBe(false);
    expect(memoryRateLimit("k", 5, 1000, 1000)).toBe(true);
  });
});

describe("hitRateLimit / clearRateLimit (no Redis)", () => {
  it("keys by policy name and a hash of the IP, never the raw IP", () => {
    const key = rateLimitKey(policy, "203.0.113.7");
    expect(key).toMatch(/^ratelimit:test:[0-9a-f]{32}$/);
    expect(key).not.toContain("203.0.113.7");
  });

  it("blocks after max hits and starts over once cleared", async () => {
    for (let i = 0; i < policy.max; i++) {
      expect(await hitRateLimit(policy, "1.2.3.4")).toBe(true);
    }
    expect(await hitRateLimit(policy, "1.2.3.4")).toBe(false);
    expect(await hitRateLimit({ ...policy, name: "other" }, "1.2.3.4")).toBe(true);

    await clearRateLimit(policy, "1.2.3.4");
    expect(await hitRateLimit(policy, "1.2.3.4")).toBe(true);
  });
});
