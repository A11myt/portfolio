import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  readSession,
  renewedSessionCookie,
} from "@/src/lib/auth";

const PUBLIC_ADMIN_PATHS = new Set([
  "/admin/login",
  "/api/admin/login",
  "/api/admin/logout",
]);

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC_ADMIN_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await readSession(token);

  if (session) {
    const res = NextResponse.next();
    // Sliding idle timeout: activity pushes the expiry forward (up to the
    // absolute limit), so only an unused session runs out after 24 h.
    const renewed = await renewedSessionCookie(session);
    if (renewed) res.headers.append("Set-Cookie", renewed);
    return res;
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.redirect(new URL("/admin/login", req.url));
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
