import type { NextApiRequest, NextApiResponse } from "next";
import {
  checkRateLimit,
  getClientIp,
  isMailConfigured,
  sendContactMail,
  validateContactMessage,
} from "@/src/lib/contact";

export const config = {
  api: { bodyParser: { sizeLimit: "16kb" } },
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  // Not set up yet (no mail provider): the UI falls back to mailto.
  if (!isMailConfigured()) {
    return res.status(503).json({ error: "not_configured" });
  }

  // Honeypot: real users never fill the hidden "website" field. Pretend
  // success so bots don't learn anything.
  const body = req.body ?? {};
  if (typeof body.website === "string" && body.website.length > 0) {
    return res.status(200).json({ ok: true });
  }

  const ip = getClientIp(
    req.headers["x-forwarded-for"],
    req.socket.remoteAddress,
  );
  if (!(await checkRateLimit(ip))) {
    return res.status(429).json({ error: "rate_limited" });
  }

  const result = validateContactMessage(body);
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }

  try {
    await sendContactMail(result.value);
  } catch (err) {
    console.error("contact: sending failed", err);
    return res.status(502).json({ error: "send_failed" });
  }
  return res.status(200).json({ ok: true });
}
