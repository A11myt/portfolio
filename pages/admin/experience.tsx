import { useMemo } from "react";
import AdminLayout from "@/src/components/Admin/AdminLayout";
import TagPickerField from "@/src/components/Admin/TagPickerField";
import Field from "@/src/components/Admin/Field";
import SaveBar from "@/src/components/Admin/SaveBar";
import { useAdminCollection } from "@/src/components/Admin/useAdminCollection";
import { validateJob } from "@/src/lib/contentRules";
import { normalizeJobs } from "@/src/lib/validation";
import { Job } from "@/src/types/Types";

const blankJob = (): Job => ({
  Company: "",
  Belonging: "",
  Description: { de: "", en: "" },
  Stack: [],
  EmployeeReferences: "",
});

export default function AdminExperience() {
  const {
    items: jobs,
    loadState,
    dirty,
    saving,
    message,
    savedOk,
    update,
    add,
    remove,
    save,
    errorFor,
    touch,
  } = useAdminCollection<Job>({
    endpoint: "/api/admin/experience",
    validate: validateJob,
    normalize: normalizeJobs,
  });

  const stackOptions = useMemo(
    () =>
      Array.from(new Set(jobs.flatMap((job) => job.Stack))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [jobs],
  );

  if (loadState !== "ready") {
    return (
      <AdminLayout title="Experience">
        {loadState === "loading" ? (
          <p>Loading...</p>
        ) : (
          <p role="alert">
            Could not load experience. Reload the page or log in again.
          </p>
        )}
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Experience" dirty={dirty}>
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
                  type="button"
                  onClick={() => remove(index)}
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
                onChange={(Company) => update(index, { Company })}
                onBlur={() => touch(index, "Company")}
                error={errorFor(index, "Company")}
              />
              <Field
                id={`job-${index}-Belonging`}
                label={<>Belonging (e.g. &quot;2023 - Present&quot;)</>}
                required
                value={job.Belonging}
                onChange={(Belonging) => update(index, { Belonging })}
                onBlur={() => touch(index, "Belonging")}
                error={errorFor(index, "Belonging")}
              />
              <Field
                id={`job-${index}-Description-de`}
                label="Description (DE)"
                multiline
                required
                value={job.Description.de}
                onChange={(de) =>
                  update(index, { Description: { ...job.Description, de } })
                }
                onBlur={() => touch(index, "Description.de")}
                error={errorFor(index, "Description.de")}
              />
              <Field
                id={`job-${index}-Description-en`}
                label="Description (EN)"
                multiline
                required
                value={job.Description.en}
                onChange={(en) =>
                  update(index, { Description: { ...job.Description, en } })
                }
                onBlur={() => touch(index, "Description.en")}
                error={errorFor(index, "Description.en")}
              />
              <TagPickerField
                label="Stack"
                value={job.Stack}
                options={stackOptions}
                onChange={(Stack) => update(index, { Stack })}
              />
              <Field
                id={`job-${index}-EmployeeReferences`}
                label="Employee reference PDF path (optional)"
                placeholder="/documents/example.pdf"
                value={job.EmployeeReferences ?? ""}
                onChange={(EmployeeReferences) =>
                  update(index, { EmployeeReferences })
                }
                onBlur={() => touch(index, "EmployeeReferences")}
                error={errorFor(index, "EmployeeReferences")}
              />
            </div>
          ))}
        </div>

        <SaveBar
          onAdd={() => add(blankJob())}
          onSave={save}
          saving={saving}
          dirty={dirty}
          message={message}
          savedOk={savedOk}
          viewHref="/#experience"
        />
      </div>
    </AdminLayout>
  );
}
