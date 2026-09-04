import Link from "next/link";
import AdminLayout from "@/src/components/Admin/AdminLayout";

export default function AdminDashboard() {
  return (
    <AdminLayout title="Dashboard">
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <div className="flex flex-col gap-3">
          <Link
            href="/admin/experience"
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface)]/50 p-4 hover:border-[var(--color-accent)]/50"
          >
            Manage Experience
          </Link>
          <Link
            href="/admin/projects"
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface)]/50 p-4 hover:border-[var(--color-accent)]/50"
          >
            Manage Projects
          </Link>
        </div>
      </div>
    </AdminLayout>
  );
}
