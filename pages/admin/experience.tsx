import { useMemo } from "react";
import AdminLayout from "@/src/components/Admin/AdminLayout";
import TagPickerField from "@/src/components/Admin/TagPickerField";
import Field from "@/src/components/Admin/Field";
import SaveBar from "@/src/components/Admin/SaveBar";
import EntryCard, {
  CollapseControls,
  useCollapsed,
} from "@/src/components/Admin/EntryCard";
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
    ids,
    loadState,
    dirty,
    saving,
    message,
    savedOk,
    update,
    add,
    remove,
    move,
    undoRemove,
    lastRemoved,
    save,
    errorFor,
    visibleErrorCount,
    touch,
  } = useAdminCollection<Job>({
    endpoint: "/api/admin/experience",
    validate: validateJob,
    normalize: normalizeJobs,
  });
  const cards = useCollapsed();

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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">Experience</h1>
          <CollapseControls
            onCollapseAll={() => cards.collapseAll(ids)}
            onExpandAll={cards.expandAll}
          />
        </div>

        <div className="flex flex-col gap-6">
          {jobs.map((job, index) => (
            <EntryCard
              key={ids[index]}
              bodyId={`job-${ids[index]}-fields`}
              index={index}
              total={jobs.length}
              title={job.Company}
              subtitle={job.Belonging}
              errorCount={visibleErrorCount(index)}
              open={cards.isOpen(ids[index])}
              onToggle={() => cards.toggle(ids[index])}
              onMove={(delta) => move(index, delta)}
              onDelete={() => remove(index)}
            >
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
            </EntryCard>
          ))}
        </div>

        <SaveBar
          onAdd={() => add(blankJob())}
          onSave={save}
          saving={saving}
          dirty={dirty}
          message={message}
          savedOk={savedOk}
          removedLabel={
            lastRemoved ? lastRemoved.Company : null
          }
          onUndo={undoRemove}
          viewHref="/#experience"
        />
      </div>
    </AdminLayout>
  );
}
