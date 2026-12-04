import { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/src/components/Admin/AdminLayout";
import TagPickerField from "@/src/components/Admin/TagPickerField";
import Field from "@/src/components/Admin/Field";
import { useEntryErrors } from "@/src/components/Admin/useEntryErrors";
import { saveErrorMessage } from "@/src/components/Admin/saveErrorMessage";
import { validateJob } from "@/src/lib/contentRules";
import { Job } from "@/src/types/Types";

export default function AdminExperience() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { errorFor, touch, resetTouched, revealAll, errorCount } =
    useEntryErrors(jobs, validateJob);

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
    resetTouched();
  };

  const handleSave = async () => {
    if (errorCount > 0) {
      revealAll();
      setMessage(
        `Fix ${errorCount} ${errorCount === 1 ? "field" : "fields"} before saving.`,
      );
      return;
    }
    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/admin/experience", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(jobs),
    });
    setSaving(false);
    setMessage(res.ok ? "Saved." : await saveErrorMessage(res));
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
                  className="text-sm text-[var(--color-danger)] hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
              <Field
                id={`job-${index}-Company`}
                label="Company"
                required
                value={job.Company}
                onChange={(Company) => updateJob(index, { Company })}
                onBlur={() => touch(index, "Company")}
                error={errorFor(index, "Company")}
              />
              <Field
                id={`job-${index}-Belonging`}
                label={<>Belonging (e.g. &quot;2023 - Present&quot;)</>}
                required
                value={job.Belonging}
                onChange={(Belonging) => updateJob(index, { Belonging })}
                onBlur={() => touch(index, "Belonging")}
                error={errorFor(index, "Belonging")}
              />
              <Field
                id={`job-${index}-Description-de`}
                label="Description (DE)"
                multiline
                required
                value={job.Description.de}
                onChange={(value) => updateDescription(index, "de", value)}
                onBlur={() => touch(index, "Description.de")}
                error={errorFor(index, "Description.de")}
              />
              <Field
                id={`job-${index}-Description-en`}
                label="Description (EN)"
                multiline
                required
                value={job.Description.en}
                onChange={(value) => updateDescription(index, "en", value)}
                onBlur={() => touch(index, "Description.en")}
                error={errorFor(index, "Description.en")}
              />
              <TagPickerField
                label="Stack"
                value={job.Stack}
                options={stackOptions}
                onChange={(tags) => updateStack(index, tags)}
              />
              <Field
                id={`job-${index}-EmployeeReferences`}
                label="Employee reference PDF path (optional)"
                placeholder="/documents/example.pdf"
                value={job.EmployeeReferences ?? ""}
                onChange={(EmployeeReferences) =>
                  updateJob(index, { EmployeeReferences })
                }
                onBlur={() => touch(index, "EmployeeReferences")}
                error={errorFor(index, "EmployeeReferences")}
              />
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
            <span
              role="status"
              className="text-sm text-[var(--color-text-tertiary)]"
            >
              {message}
            </span>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
