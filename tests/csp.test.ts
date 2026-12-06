import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, scriptHashSource } from "@/src/lib/csp";
import { THEME_INIT_SCRIPT } from "@/src/lib/themeScript";

const directive = (policy: string, name: string) =>
  policy
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `));

describe("scriptHashSource", () => {
  it("is the base64 SHA-256 of the exact script text", () => {
    const expected = createHash("sha256").update("alert(1)").digest("base64");
    expect(scriptHashSource("alert(1)")).toBe(`'sha256-${expected}'`);
  });

  it("changes when a single character changes", () => {
    expect(scriptHashSource(THEME_INIT_SCRIPT)).not.toBe(scriptHashSource(`${THEME_INIT_SCRIPT} `));
  });
});

describe("buildContentSecurityPolicy", () => {
  const prod = buildContentSecurityPolicy();

  it("allows only same-origin scripts plus the theme script hash in production", () => {
    expect(directive(prod, "script-src")).toBe(
      `script-src 'self' ${scriptHashSource(THEME_INIT_SCRIPT)}`,
    );
    expect(prod).not.toContain("unsafe-eval");
    expect(prod).not.toMatch(/script-src[^;]*unsafe-inline/);
  });

  it("locks down framing, plugins, base URI and form targets", () => {
    expect(directive(prod, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(prod, "object-src")).toBe("object-src 'none'");
    expect(directive(prod, "base-uri")).toBe("base-uri 'self'");
    expect(directive(prod, "form-action")).toBe("form-action 'self'");
    expect(directive(prod, "connect-src")).toBe("connect-src 'self'");
  });

  it("relaxes only eval, Vercel's debug scripts and the HMR websocket for next dev", () => {
    const dev = buildContentSecurityPolicy({ dev: true });
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(directive(dev, "script-src")).toContain("https://va.vercel-scripts.com");
    expect(prod).not.toContain("vercel-scripts");
    expect(directive(dev, "connect-src")).toBe("connect-src 'self' ws: wss:");
    expect(directive(dev, "frame-ancestors")).toBe("frame-ancestors 'none'");
  });

  it("reports violations to the own endpoint via report-uri", () => {
    expect(directive(prod, "report-uri")).toBe("report-uri /api/csp-report");
    // report-to would make Chromium skip report-uri (see csp.ts).
    expect(directive(prod, "report-to")).toBeUndefined();
  });

  it("is a single header line", () => {
    expect(prod).not.toMatch(/[\r\n]/);
  });
});
