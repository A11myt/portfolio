import { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/src/components/Admin/AdminLayout";
import TagPickerField from "@/src/components/Admin/TagPickerField";
import Field from "@/src/components/Admin/Field";
import { useEntryErrors } from "@/src/components/Admin/useEntryErrors";
import { validateProject } from "@/src/lib/contentRules";
import { saveErrorMessage } from "@/src/components/Admin/saveErrorMessage";
import { GithubProject } from "@/src/types/Types";

export default function AdminProjects() {
  const [projects, setProjects] = useState<GithubProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { errorFor, touch, resetTouched, revealAll, errorCount } =
    useEntryErrors(projects, validateProject);

  useEffect(() => {
    fetch("/api/admin/projects")
      .then((res) => res.json())
      .then((data: GithubProject[]) => setProjects(data))
      .finally(() => setLoading(false));
  }, []);

  const updateProject = (index: number, patch: Partial<GithubProject>) => {
    setProjects((prev) =>
      prev.map((project, i) =>
        i === index ? { ...project, ...patch } : project,
      ),
    );
  };

  const updateDescription = (
    index: number,
    lang: "de" | "en",
    value: string,
  ) => {
    setProjects((prev) =>
      prev.map((project, i) =>
        i === index
          ? {
              ...project,
              Description: { ...project.Description, [lang]: value },
            }
          : project,
      ),
    );
  };

  const updateBuiltWith = (index: number, tags: string[]) => {
    updateProject(index, { BuiltWith: tags });
  };

  const builtWithOptions = useMemo(
    () =>
      Array.from(new Set(projects.flatMap((project) => project.BuiltWith))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [projects],
  );

  const addProject = () => {
    setProjects((prev) => [
      ...prev,
      {
        Year: "",
        Name: "",
        MadeAt: "",
        Image: "",
        Description: { de: "", en: "" },
        BuiltWith: [],
        Link: "",
        frontPage: false,
      },
    ]);
  };

  const removeProject = (index: number) => {
    setProjects((prev) => prev.filter((_, i) => i !== index));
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
    const res = await fetch("/api/admin/projects", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(projects),
    });
    setSaving(false);
    setMessage(res.ok ? "Saved." : await saveErrorMessage(res));
  };

  if (loading) {
    return (
      <AdminLayout title="Projects">
        <p>Loading...</p>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Projects">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <h1 className="text-3xl font-bold">Projects</h1>

        <div className="flex flex-col gap-6">
          {projects.map((project, index) => (
            <div
              key={index}
              className="flex flex-col gap-3 rounded border border-[var(--color-border)] bg-[var(--color-surface)]/50 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-[var(--color-text-tertiary)]">
                  Entry {index + 1}
                </span>
                <button
                  onClick={() => removeProject(index)}
                  className="text-sm text-[var(--color-danger)] hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field
                  id={`project-${index}-Year`}
                  label="Year (MM-YYYY)"
                  placeholder="03-2026"
                  required
                  value={project.Year}
                  onChange={(Year) => updateProject(index, { Year })}
                  onBlur={() => touch(index, "Year")}
                  error={errorFor(index, "Year")}
                />
                <Field
                  id={`project-${index}-Name`}
                  label="Name"
                  required
                  value={project.Name}
                  onChange={(Name) => updateProject(index, { Name })}
                  onBlur={() => touch(index, "Name")}
                  error={errorFor(index, "Name")}
                />
                <Field
                  id={`project-${index}-MadeAt`}
                  label="Made at"
                  value={project.MadeAt}
                  onChange={(MadeAt) => updateProject(index, { MadeAt })}
                />
                <Field
                  id={`project-${index}-Image`}
                  label="Image path"
                  placeholder="/images/example.png"
                  value={project.Image}
                  onChange={(Image) => updateProject(index, { Image })}
                  onBlur={() => touch(index, "Image")}
                  error={errorFor(index, "Image")}
                />
              </div>
              <Field
                id={`project-${index}-Description-de`}
                label="Description (DE)"
                multiline
                required={project.frontPage}
                value={project.Description.de}
                onChange={(value) => updateDescription(index, "de", value)}
                onBlur={() => touch(index, "Description.de")}
                error={errorFor(index, "Description.de")}
              />
              <Field
                id={`project-${index}-Description-en`}
                label="Description (EN)"
                multiline
                required={project.frontPage}
                value={project.Description.en}
                onChange={(value) => updateDescription(index, "en", value)}
                onBlur={() => touch(index, "Description.en")}
                error={errorFor(index, "Description.en")}
              />
              <TagPickerField
                label="Built with"
                value={project.BuiltWith}
                options={builtWithOptions}
                onChange={(tags) => updateBuiltWith(index, tags)}
              />
              <Field
                id={`project-${index}-Link`}
                label="Link"
                placeholder="https://github.com/..."
                required
                value={project.Link}
                onChange={(Link) => updateProject(index, { Link })}
                onBlur={() => touch(index, "Link")}
                error={errorFor(index, "Link")}
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={project.frontPage}
                  onChange={(e) =>
                    updateProject(index, { frontPage: e.target.checked })
                  }
                />
                Show on homepage
              </label>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={addProject}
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
