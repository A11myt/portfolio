import { GetServerSideProps } from "next";
import { SITE_URL } from "@/src/lib/seo";

const STATIC_ROUTES = ["/", "/projects", "/manifest"];

function generateSitemap(): string {
  const urls = STATIC_ROUTES.map(
    (route) => `  <url>
    <loc>${SITE_URL}${route}</loc>
    <changefreq>weekly</changefreq>
    <priority>${route === "/" ? "1.0" : "0.7"}</priority>
  </url>`,
  ).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  res.setHeader("Content-Type", "application/xml");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.write(generateSitemap());
  res.end();

  return { props: {} };
};

export default function Sitemap() {
  return null;
}
