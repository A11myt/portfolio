import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { mockRequest, mockResponse } from "./helpers/apiMocks";

// Redis-backed content store is mocked: the routes must never touch it
// unless the session is valid and the payload passed validation.
vi.mock("@/src/lib/content", () => ({
  getContentStatus: vi.fn(async () => ({
    redis: "connected",
    experience: { source: "redis", count: 1 },
    projects: { source: "seed", count: 9 },
  })),
  getExperience: vi.fn(async () => [{ Company: "Seed" }]),
  saveExperience: vi.fn(async () => {}),
  getProjects: vi.fn(async () => [{ Name: "Seed" }]),
  saveProjects: vi.fn(async () => {}),
  getEducation: vi.fn(async () => [{ Institution: "Seed" }]),
  saveEducation: vi.fn(async () => {}),
  getProfile: vi.fn(async () => ({ Name: "Seed" })),
  saveProfile: vi.fn(async () => {}),
}));

import * as content from "@/src/lib/content";
import { createSessionCookie } from "@/src/lib/auth";
import experienceHandler from "@/pages/api/admin/experience";
import projectsHandler from "@/pages/api/admin/projects";
import educationHandler from "@/pages/api/admin/education";
import loginHandler, { LOGIN_RATE_LIMIT } from "@/pages/api/admin/login";
import { resetMemoryRateLimit } from "@/src/lib/rateLimit";
import statusHandler from "@/pages/api/admin/status";
import backupHandler from "@/pages/api/admin/backup";
import profileHandler from "@/pages/api/admin/profile";
import profileSeed from "@/data/Profile.json";

let sessionCookie: string;

const validJob = {
  Company: "  Acme  ",
  Belonging: "2023 - Present",
  Description: { de: "Text", en: "Text" },
  Stack: [" React ", "TS"],
  EmployeeReferences: "",
};

const validProject = {
  Year: "03-2026",
  Name: " Portfolio ",
  MadeAt: "",
  Image: "/x.png",
  Description: { de: "Text", en: "Text" },
  BuiltWith: ["Next.js "],
  Link: "https://example.com",
  frontPage: true,
};

const validEducation = {
  Institution: " TH Example ",
  Degree: { de: "B.Sc. Informatik", en: "B.Sc. Computer Science" },
  Period: "2018 - 2021",
  Location: "",
  Description: { de: "Text", en: "Text" },
  Link: "",
  Certificate: "",
};

beforeAll(async () => {
  process.env.SESSION_SECRET = "test-secret-at-least-32-characters-long";
  sessionCookie = (await createSessionCookie()).split(";")[0];
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe.each([
  ["experience", experienceHandler, content.saveExperience, validJob, ["/", "/cv"]],
  [
    "projects",
    projectsHandler,
    content.saveProjects,
    validProject,
    ["/", "/projects", "/cv"],
  ],
  ["education", educationHandler, content.saveEducation, validEducation, ["/", "/cv"]],
] as const)("/api/admin/%s", (_name, handler, save, item, paths) => {
  it("401s without a session, before reading or writing anything", async () => {
    for (const method of ["GET", "PUT"]) {
      const res = mockResponse();
      await handler(mockRequest({ method, body: [item] }), res);
      expect(res.statusCode).toBe(401);
    }
    const res = mockResponse();
    await handler(
      mockRequest({ method: "PUT", body: [item], cookie: "admin_session=forged" }),
      res,
    );
    expect(res.statusCode).toBe(401);
    expect(save).not.toHaveBeenCalled();
  });

  it("GET returns the current content", async () => {
    const res = mockResponse();
    await handler(mockRequest({ method: "GET", cookie: sessionCookie }), res);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it.each([
    ["not an array", { foo: 1 }],
    ["missing fields", [{}]],
    ["null", null],
  ])("PUT 400s on a broken payload (%s)", async (_label, body) => {
    const res = mockResponse();
    await handler(
      mockRequest({ method: "PUT", body, cookie: sessionCookie }),
      res,
    );
    expect(res.statusCode).toBe(400);
    expect(save).not.toHaveBeenCalled();
    expect(res.revalidate).not.toHaveBeenCalled();
  });

  it("PUT saves the trimmed payload and revalidates the public pages", async () => {
    const res = mockResponse();
    await handler(
      mockRequest({ method: "PUT", body: [item], cookie: sessionCookie }),
      res,
    );
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalledTimes(1);
    const saved = vi.mocked(save).mock.calls[0][0] as Array<
      Record<string, unknown>
    >;
    expect(saved[0].Company ?? saved[0].Name ?? saved[0].Institution).toMatch(/^\S.*\S$/);
    expect(res.revalidated).toEqual(paths);
  });

  it("PUT still reports success when revalidation fails (data is saved)", async () => {
    const res = mockResponse({ revalidateFails: true });
    await handler(
      mockRequest({ method: "PUT", body: [item], cookie: sessionCookie }),
      res,
    );
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("PUT 500s and skips revalidation when saving fails", async () => {
    vi.mocked(save).mockRejectedValueOnce(new Error("redis down"));
    const res = mockResponse();
    await handler(
      mockRequest({ method: "PUT", body: [item], cookie: sessionCookie }),
      res,
    );
    expect(res.statusCode).toBe(500);
    expect(res.revalidate).not.toHaveBeenCalled();
  });

  it("PUT 400s with field errors when content rules fail, without saving", async () => {
    const broken = { ...item, Description: { de: "", en: "Text" } };
    const res = mockResponse();
    await handler(
      mockRequest({ method: "PUT", body: [item, broken], cookie: sessionCookie }),
      res,
    );
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({
      error: "Some fields are invalid",
      fieldErrors: [
        {
          index: 1,
          errors: { "Description.de": "German description is required." },
        },
      ],
    });
    expect(save).not.toHaveBeenCalled();
    expect(res.revalidate).not.toHaveBeenCalled();
  });

  it("405s on other methods", async () => {
    const res = mockResponse();
    await handler(mockRequest({ method: "DELETE", cookie: sessionCookie }), res);
    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe("GET, PUT");
  });
});

describe("/api/admin/login", () => {
  beforeAll(async () => {
    process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash("correct horse", 4);
    // No Redis: the route must fall back to the in-memory limiter.
    delete process.env.REDIS_REST_URL;
    delete process.env.REDIS_REST_TOKEN;
  });
  beforeEach(() => resetMemoryRateLimit());

  const attempt = async (password: string, ip = "203.0.113.5") => {
    const res = mockResponse();
    await loginHandler(
      mockRequest({ method: "POST", body: { password }, remoteAddress: ip }),
      res,
    );
    return res;
  };

  it("405s on GET", async () => {
    const res = mockResponse();
    await loginHandler(mockRequest({ method: "GET" }), res);
    expect(res.statusCode).toBe(405);
  });

  it("401s on wrong or missing password without setting a cookie", async () => {
    for (const body of [{ password: "nope" }, {}, undefined, { password: 1 }]) {
      const res = mockResponse();
      await loginHandler(mockRequest({ method: "POST", body }), res);
      expect(res.statusCode).toBe(401);
      expect(res.headers["set-cookie"]).toBeUndefined();
    }
  });

  it("sets an httpOnly session cookie on the right password", async () => {
    const res = mockResponse();
    await loginHandler(
      mockRequest({ method: "POST", body: { password: "correct horse" } }),
      res,
    );
    expect(res.statusCode).toBe(200);
    expect(String(res.headers["set-cookie"])).toMatch(/^admin_session=.*HttpOnly/i);
  });

  it(`429s after ${LOGIN_RATE_LIMIT.max} attempts, even with the right password`, async () => {
    for (let i = 0; i < LOGIN_RATE_LIMIT.max; i++) {
      expect((await attempt("nope")).statusCode).toBe(401);
    }
    const blocked = await attempt("correct horse");
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["retry-after"]).toBe(String(LOGIN_RATE_LIMIT.windowSeconds));
    expect(blocked.headers["set-cookie"]).toBeUndefined();

    // Other clients are not affected.
    expect((await attempt("correct horse", "198.51.100.9")).statusCode).toBe(200);
  });

  it("a successful login resets the counter", async () => {
    for (let i = 0; i < LOGIN_RATE_LIMIT.max - 1; i++) await attempt("nope");
    expect((await attempt("correct horse")).statusCode).toBe(200);
    for (let i = 0; i < LOGIN_RATE_LIMIT.max - 1; i++) {
      expect((await attempt("nope")).statusCode).toBe(401);
    }
  });
});

describe("/api/admin/status and /api/admin/backup", () => {
  it.each([
    ["status", statusHandler],
    ["backup", backupHandler],
  ] as const)("%s 401s without a session and 405s on writes", async (_n, handler) => {
    const anon = mockResponse();
    await handler(mockRequest({ method: "GET" }), anon);
    expect(anon.statusCode).toBe(401);

    const put = mockResponse();
    await handler(mockRequest({ method: "PUT", cookie: sessionCookie }), put);
    expect(put.statusCode).toBe(405);
  });

  it("status reports where the content comes from", async () => {
    const res = mockResponse();
    await statusHandler(mockRequest({ method: "GET", cookie: sessionCookie }), res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ redis: "connected", projects: { source: "seed" } });
    // Session info for the dashboard (no Redis here: no history).
    const { session } = res.body as { session: Record<string, unknown> };
    expect(session).toMatchObject({ logins: [], lastLogout: null });
    for (const key of ["loginAt", "expiresAt", "maxUntil"]) {
      expect(session[key]).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("backup is a dated attachment with both lists and the profile", async () => {
    const res = mockResponse();
    await backupHandler(mockRequest({ method: "GET", cookie: sessionCookie }), res);
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-disposition"]).toMatch(
      /^attachment; filename="portfolio-content-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    expect(res.body).toMatchObject({
      version: 3,
      experience: [{ Company: "Seed" }],
      education: [{ Institution: "Seed" }],
      projects: [{ Name: "Seed" }],
      profile: { Name: "Seed" },
    });
  });
});

describe("/api/admin/profile", () => {
  it("401s without a session", async () => {
    for (const method of ["GET", "PUT"]) {
      const res = mockResponse();
      await profileHandler(mockRequest({ method, body: profileSeed }), res);
      expect(res.statusCode).toBe(401);
    }
    expect(content.getProfile).not.toHaveBeenCalled();
    expect(content.saveProfile).not.toHaveBeenCalled();
  });

  it("returns the current profile", async () => {
    const res = mockResponse();
    await profileHandler(mockRequest({ cookie: sessionCookie }), res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ Name: "Seed" });
  });

  it("saves the normalized profile and revalidates every page showing it", async () => {
    const res = mockResponse();
    await profileHandler(
      mockRequest({
        method: "PUT",
        cookie: sessionCookie,
        body: { ...profileSeed, Name: "  New Name ", Socials: [] },
      }),
      res,
    );
    expect(res.statusCode).toBe(200);
    expect(content.saveProfile).toHaveBeenCalledWith({
      ...profileSeed,
      Name: "New Name",
      Socials: [],
      Languages: [],
      EducationFirst: false,
    });
    expect(res.revalidated).toEqual(["/", "/projects", "/manifest", "/impressum", "/privacy", "/cv"]);
  });

  it("rejects malformed payloads and rule violations", async () => {
    let res = mockResponse();
    await profileHandler(
      mockRequest({ method: "PUT", cookie: sessionCookie, body: [profileSeed] }),
      res,
    );
    expect(res.statusCode).toBe(400);

    res = mockResponse();
    await profileHandler(
      mockRequest({
        method: "PUT",
        cookie: sessionCookie,
        body: {
          ...profileSeed,
          Name: "",
          Socials: [{ Platform: "github", Url: "ftp://x" }],
        },
      }),
      res,
    );
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({
      error: "Some fields are invalid",
      fieldErrors: [
        {
          index: 0,
          errors: {
            Name: "Name is required.",
            "Socials.0.Url": "URL must start with http:// or https://.",
          },
        },
      ],
    });
    expect(content.saveProfile).not.toHaveBeenCalled();
  });

  it("405s other methods", async () => {
    const res = mockResponse();
    await profileHandler(mockRequest({ method: "DELETE", cookie: sessionCookie }), res);
    expect(res.statusCode).toBe(405);
  });
});
