import type { NextApiRequest, NextApiResponse } from "next";
import { clearSessionCookie } from "@/src/lib/auth";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Set-Cookie", clearSessionCookie());
  return res.status(200).json({ ok: true });
}
