import { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Seo from "@/src/components/Seo";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/profile", label: "Profile" },
  { href: "/admin/experience", label: "Experience" },
  { href: "/admin/projects", label: "Projects" },
  { href: "/admin/education", label: "Education" },
];

const LEAVE_PROMPT = "You have unsaved changes. Leave this page and discard them?";

export default function AdminLayout({
  title,
  children,
  dirty = false,
}: {
  title: string;
  children: ReactNode;
  /** Unsaved edits on the page: nav links and logout ask before leaving. */
  dirty?: boolean;
}) {
  const router = useRouter();
  const confirmLeave = () => !dirty || window.confirm(LEAVE_PROMPT);

  const handleLogout = async () => {
    if (!confirmLeave()) return;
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
                aria-current={active ? "page" : undefined}
                onClick={(e) => {
                  if (!confirmLeave()) e.preventDefault();
                }}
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
          className="cursor-pointer rounded px-2 py-2 text-left text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-accent)]"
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
