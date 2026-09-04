import type { NextApiRequest, NextApiResponse } from "next";
import bcrypt from "bcryptjs";
import { createSessionCookie } from "@/src/lib/auth";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const passwordHash = process.env.ADMIN_PASSWORD_HASH;
  const { password } = req.body ?? {};

  if (typeof password !== "string" || !passwordHash) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const valid = await bcrypt.compare(password, passwordHash);
  if (!valid) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  res.setHeader("Set-Cookie", await createSessionCookie());
  return res.status(200).json({ ok: true });
}
