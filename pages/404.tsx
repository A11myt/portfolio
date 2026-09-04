import Link from "next/link";
import Seo from "@/src/components/Seo";

export default function Custom404() {
  return (
    <div className="bg-grid" style={{ width: "100%", height: "100vh" }}>
      <Seo
        title="404 - Page Not Found"
        description="The page you are looking for might have been removed or is temporarily unavailable."
        path="/404"
        noindex
      />
      <main className="flex flex-col items-center justify-center h-screen text-[var(--color-text-primary)]">
        <h2 className="text-5xl font-extrabold">404 - Page Not Found</h2>
        <p className="text-2xl mt-4">The page you are looking for might have been removed or is temporarily unavailable.</p>
        <Link href="/">
          <p>Back to Home</p>
        </Link>
      </main>
    </div>
  );
}