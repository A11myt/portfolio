import { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/src/components/Admin/AdminLayout";
import TagPickerField from "@/src/components/Admin/TagPickerField";
import { Job } from "@/src/types/Types";

export default function AdminExperience() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/experience")
      .then((res) => res.json())
      .then((data: Job[]) => setJobs(data))
      .finally(() => setLoading(false));
  }, []);

  const updateJob = (index: number, patch: Partial<Job>) => {
    setJobs((prev) =>
      prev.map((job, i) => (i === index ? { ...job, ...patch } : job)),
    );
  };

  const updateDescription = (
    index: number,
    lang: "de" | "en",
    value: string,
  ) => {
    setJobs((prev) =>
      prev.map((job, i) =>
        i === index
          ? { ...job, Description: { ...job.Description, [lang]: value } }
          : job,
      ),
    );
  };

  const updateStack = (index: number, tags: string[]) => {
    updateJob(index, { Stack: tags });
  };

  const stackOptions = useMemo(
    () =>
      Array.from(new Set(jobs.flatMap((job) => job.Stack))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [jobs],
  );

  const addJob = () => {
    setJobs((prev) => [
      ...prev,
      {
        Company: "",
        Belonging: "",
        Description: { de: "", en: "" },
        Stack: [],
        EmployeeReferences: "",
      },
    ]);
  };

  const removeJob = (index: number) => {
    setJobs((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/admin/experience", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(jobs),
    });
    setSaving(false);
    setMessage(res.ok ? "Saved." : "Failed to save.");
  };

  if (loading) {
    return (
      <AdminLayout title="Experience">
        <p>Loading...</p>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Experience">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <h1 className="text-3xl font-bold">Experience</h1>

        <div className="flex flex-col gap-6">
          {jobs.map((job, index) => (
            <div
              key={index}
              className="flex flex-col gap-3 rounded border border-[var(--color-border)] bg-[var(--color-surface)]/50 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-[var(--color-text-tertiary)]">
                  Entry {index + 1}
                </span>
                <button
                  onClick={() => removeJob(index)}
                  className="text-sm text-red-400 hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
              <label className="flex flex-col gap-1 text-sm">
                Company
                <input
                  value={job.Company}
                  onChange={(e) =>
                    updateJob(index, { Company: e.target.value })
                  }
                  className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Belonging (e.g. &quot;2023 - Present&quot;)
                <input
                  value={job.Belonging}
                  onChange={(e) =>
                    updateJob(index, { Belonging: e.target.value })
                  }
                  className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Description (DE)
                <textarea
                  value={job.Description.de}
                  onChange={(e) =>
                    updateDescription(index, "de", e.target.value)
                  }
                  rows={3}
                  className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Description (EN)
                <textarea
                  value={job.Description.en}
                  onChange={(e) =>
                    updateDescription(index, "en", e.target.value)
                  }
                  rows={3}
                  className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                />
              </label>
              <TagPickerField
                label="Stack"
                value={job.Stack}
                options={stackOptions}
                onChange={(tags) => updateStack(index, tags)}
              />
              <label className="flex flex-col gap-1 text-sm">
                Employee reference PDF path (optional)
                <input
                  value={job.EmployeeReferences ?? ""}
                  onChange={(e) =>
                    updateJob(index, { EmployeeReferences: e.target.value })
                  }
                  className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                />
              </label>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={addJob}
            className="rounded border border-[var(--color-border)] px-3 py-2 text-sm hover:border-[var(--color-accent)]/50 cursor-pointer"
          >
            + Add entry
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded bg-[var(--color-accent)] px-4 py-2 font-semibold text-[var(--color-accent-contrast)] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            {saving ? "Saving..." : "Save All"}
          </button>
          {message && (
            <span className="text-sm text-[var(--color-text-tertiary)]">
              {message}
            </span>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
