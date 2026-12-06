import type { NextApiRequest, NextApiResponse } from "next";
import {
  CSP_REPORT_RATE_LIMIT,
  parseCspReports,
  recordCspReports,
} from "@/src/lib/cspReport";
import { getClientIp, hitRateLimit } from "@/src/lib/rateLimit";

// Browsers send these as `application/csp-report` / `application/reports+json`,
// which Next's body parser hands over as a string; parseCspReports handles both.
export const config = {
  api: { bodyParser: { sizeLimit: "16kb" } },
};

/**
 * Receiver for CSP violation reports (`report-uri`; `report-to` format too, see
 * src/lib/csp.ts). Public by necessity -- browsers post here without any
 * session -- so it is rate-limited, size-limited, stores only sanitized
 * fields and always answers 204 without telling the client anything.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  res.setHeader("Cache-Control", "no-store");

  const ip = getClientIp(req.headers["x-forwarded-for"], req.socket.remoteAddress);
  if (!(await hitRateLimit(CSP_REPORT_RATE_LIMIT, ip))) {
    return res.status(429).end();
  }

  const violations = parseCspReports(req.body);
  if (violations.length > 0) {
    // Also in the Vercel function logs, in case Redis isn't configured.
    for (const v of violations) {
      console.warn(`csp-violation ${v.directive} blocked=${v.blocked} page=${v.page}`);
    }
    await recordCspReports(violations);
  }
  return res.status(204).end();
}
