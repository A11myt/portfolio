import { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Seo from "@/src/components/Seo";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/experience", label: "Experience" },
  { href: "/admin/projects", label: "Projects" },
];

export default function AdminLayout({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
  };

  return (
    <div className="bg-grid flex min-h-screen" style={{ width: "100%" }}>
      <Seo title={`${title} - Admin`} path={router.pathname} noindex />
      <aside className="flex w-56 shrink-0 flex-col justify-between border-r border-[var(--color-border)] bg-[var(--color-surface)]/50 p-4 backdrop-blur">
        <div className="flex flex-col gap-1">
          <span className="mb-4 px-2 text-lg font-bold text-[var(--color-text-primary)]">
            Admin
          </span>
          {NAV_ITEMS.map((item) => {
            const active = router.pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded px-2 py-2 text-sm transition-colors duration-200 ${
                  active
                    ? "bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                    : "text-[var(--color-text-primary)] hover:bg-[var(--color-hover)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
        <button
          onClick={handleLogout}
          className="cursor-pointer rounded px-2 py-2 text-left text-sm text-[var(--color-text-tertiary)] hover:text-[var(--color-accent)]"
        >
          Log out
        </button>
      </aside>
      <main className="flex-1 px-6 py-8 text-[var(--color-text-primary)]">
        {children}
      </main>
    </div>
  );
}
