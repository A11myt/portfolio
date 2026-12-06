import type { NextConfig } from "next";
import { buildContentSecurityPolicy } from "./src/lib/csp";

// `next dev` runs with NODE_ENV=development (needs eval + HMR websocket).
const dev = process.env.NODE_ENV !== "production";
const contentSecurityPolicy = buildContentSecurityPolicy({ dev });

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // `next dev` serves `_clientMiddlewareManifest.js` as JSON, which
          // nosniff makes the browser refuse (console error on every page).
          // Production serves it with a JavaScript content type.
          ...(dev ? [] : [{ key: "X-Content-Type-Options", value: "nosniff" }]),
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
        ],
      },
    ];
  },
};

export default nextConfig;
