import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockRequest, mockResponse } from "./helpers/apiMocks";
import {
  CSP_REPORT_RATE_LIMIT,
  CSP_REPORTS_MAX,
  mergeCspReports,
  parseCspReports,
  sanitizeUri,
  type CspViolation,
} from "@/src/lib/cspReport";
import { resetMemoryRateLimit } from "@/src/lib/rateLimit";
import reportHandler from "@/pages/api/csp-report";

const legacyReport = {
  "csp-report": {
    "document-uri": "https://example.com/projects?lang=en#top",
    "violated-directive": "script-src-elem",
    "effective-directive": "script-src-elem",
    "blocked-uri": "inline",
    "source-file": "https://example.com/_next/static/chunks/main.js?v=1",
    "line-number": 12,
    "script-sample": "alert(document.cookie)",
  },
};

const reportingApiBatch = [
  {
    type: "csp-violation",
    url: "https://example.com/",
    body: {
      documentURL: "https://example.com/?secret=1",
      effectiveDirective: "img-src",
      blockedURL: "https://tracker.example.net/pixel.gif?id=42",
    },
  },
  { type: "deprecation", body: { id: "x" } },
];

describe("sanitizeUri", () => {
  it("keeps origin and path, drops query and fragment", () => {
    expect(sanitizeUri("https://a.example/x/y?q=1#f")).toBe("https://a.example/x/y");
  });
  it("reduces non-http URLs to their scheme", () => {
    expect(sanitizeUri("chrome-extension://abcdef/script.js")).toBe("chrome-extension:");
    expect(sanitizeUri("data:text/javascript,alert(1)")).toBe("data:");
  });
  it("passes keywords through", () => {
    expect(sanitizeUri("inline")).toBe("inline");
    expect(sanitizeUri("eval")).toBe("eval");
  });
});

describe("parseCspReports", () => {
  it("reads the report-uri format, also as a raw string", () => {
    const expected: CspViolation[] = [
      {
        directive: "script-src-elem",
        blocked: "inline",
        page: "https://example.com/projects",
        source: "https://example.com/_next/static/chunks/main.js:12",
      },
    ];
    expect(parseCspReports(legacyReport)).toEqual(expected);
    expect(parseCspReports(JSON.stringify(legacyReport))).toEqual(expected);
  });

  it("reads Reporting API batches and skips other report types", () => {
    expect(parseCspReports(reportingApiBatch)).toEqual([
      {
        directive: "img-src",
        blocked: "https://tracker.example.net/pixel.gif",
        page: "https://example.com/",
      },
    ]);
  });

  it("never stores the script sample", () => {
    expect(JSON.stringify(parseCspReports(legacyReport))).not.toContain("cookie");
  });

  it("ignores garbage", () => {
    expect(parseCspReports("not json")).toEqual([]);
    expect(parseCspReports(null)).toEqual([]);
    expect(parseCspReports({ hello: 1 })).toEqual([]);
    expect(parseCspReports({ "csp-report": { "blocked-uri": "inline" } })).toEqual([]);
  });

  it("caps the number of reports per request", () => {
    const many = Array.from({ length: 50 }, () => reportingApiBatch[0]);
    expect(parseCspReports(many)).toHaveLength(10);
  });
});

describe("mergeCspReports", () => {
  const v = (page: string): CspViolation => ({ directive: "img-src", blocked: "data:", page });
  const t1 = new Date("2026-12-01T10:00:00Z");
  const t2 = new Date("2026-12-02T10:00:00Z");

  it("groups repeats, counts them and moves the group to the front", () => {
    let groups = mergeCspReports([], [v("/a"), v("/b")], t1);
    expect(groups.map((g) => g.page)).toEqual(["/b", "/a"]);
    groups = mergeCspReports(groups, [v("/a")], t2);
    expect(groups.map((g) => g.page)).toEqual(["/a", "/b"]);
    expect(groups[0]).toMatchObject({
      count: 2,
      firstSeen: t1.toISOString(),
      lastSeen: t2.toISOString(),
    });
  });

  it(`keeps at most ${CSP_REPORTS_MAX} groups, dropping the oldest`, () => {
    const many = Array.from({ length: CSP_REPORTS_MAX + 5 }, (_, i) => v(`/${i}`));
    const groups = mergeCspReports([], many, t1);
    expect(groups).toHaveLength(CSP_REPORTS_MAX);
    expect(groups[0].page).toBe(`/${CSP_REPORTS_MAX + 4}`);
    expect(groups.some((g) => g.page === "/0")).toBe(false);
  });
});

describe("/api/csp-report", () => {
  beforeEach(() => {
    delete process.env.REDIS_REST_URL;
    delete process.env.REDIS_REST_TOKEN;
    resetMemoryRateLimit();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  const post = (body: unknown, ip = "198.51.100.4") =>
    mockRequest({ method: "POST", body, headers: { "x-forwarded-for": ip } });

  it("405s on GET", async () => {
    const res = mockResponse();
    await reportHandler(mockRequest({ method: "GET" }), res);
    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe("POST");
  });

  it("answers 204 and logs the sanitized violation", async () => {
    const res = mockResponse();
    await reportHandler(post(JSON.stringify(legacyReport)), res);
    expect(res.statusCode).toBe(204);
    expect(console.warn).toHaveBeenCalledWith(
      "csp-violation script-src-elem blocked=inline page=https://example.com/projects",
    );
  });

  it("answers 204 to garbage without logging", async () => {
    const res = mockResponse();
    await reportHandler(post("nope"), res);
    expect(res.statusCode).toBe(204);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("rate-limits per client", async () => {
    for (let i = 0; i < CSP_REPORT_RATE_LIMIT.max; i++) {
      await reportHandler(post(legacyReport), mockResponse());
    }
    const blocked = mockResponse();
    await reportHandler(post(legacyReport), blocked);
    expect(blocked.statusCode).toBe(429);
    const other = mockResponse();
    await reportHandler(post(legacyReport, "198.51.100.99"), other);
    expect(other.statusCode).toBe(204);
  });
});
