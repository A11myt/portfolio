import { useMemo } from "react";
import AdminLayout from "@/src/components/Admin/AdminLayout";
import TagPickerField from "@/src/components/Admin/TagPickerField";
import Field from "@/src/components/Admin/Field";
import SaveBar from "@/src/components/Admin/SaveBar";
import { useAdminCollection } from "@/src/components/Admin/useAdminCollection";
import { validateProject } from "@/src/lib/contentRules";
import { normalizeProjects } from "@/src/lib/validation";
import { GithubProject } from "@/src/types/Types";

const blankProject = (): GithubProject => ({
  Year: "",
  Name: "",
  MadeAt: "",
  Image: "",
  Description: { de: "", en: "" },
  BuiltWith: [],
  Link: "",
  frontPage: false,
});

export default function AdminProjects() {
  const {
    items: projects,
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
  } = useAdminCollection<GithubProject>({
    endpoint: "/api/admin/projects",
    validate: validateProject,
    normalize: normalizeProjects,
  });

  const builtWithOptions = useMemo(
    () =>
      Array.from(new Set(projects.flatMap((project) => project.BuiltWith))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [projects],
  );

  if (loadState !== "ready") {
    return (
      <AdminLayout title="Projects">
        {loadState === "loading" ? (
          <p>Loading...</p>
        ) : (
          <p role="alert">
            Could not load projects. Reload the page or log in again.
          </p>
        )}
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Projects" dirty={dirty}>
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
                  type="button"
                  onClick={() => remove(index)}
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
                  onChange={(Year) => update(index, { Year })}
                  onBlur={() => touch(index, "Year")}
                  error={errorFor(index, "Year")}
                />
                <Field
                  id={`project-${index}-Name`}
                  label="Name"
                  required
                  value={project.Name}
                  onChange={(Name) => update(index, { Name })}
                  onBlur={() => touch(index, "Name")}
                  error={errorFor(index, "Name")}
                />
                <Field
                  id={`project-${index}-MadeAt`}
                  label="Made at"
                  value={project.MadeAt}
                  onChange={(MadeAt) => update(index, { MadeAt })}
                />
                <Field
                  id={`project-${index}-Image`}
                  label="Image path"
                  placeholder="/images/example.png"
                  value={project.Image}
                  onChange={(Image) => update(index, { Image })}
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
                onChange={(de) =>
                  update(index, { Description: { ...project.Description, de } })
                }
                onBlur={() => touch(index, "Description.de")}
                error={errorFor(index, "Description.de")}
              />
              <Field
                id={`project-${index}-Description-en`}
                label="Description (EN)"
                multiline
                required={project.frontPage}
                value={project.Description.en}
                onChange={(en) =>
                  update(index, { Description: { ...project.Description, en } })
                }
                onBlur={() => touch(index, "Description.en")}
                error={errorFor(index, "Description.en")}
              />
              <TagPickerField
                label="Built with"
                value={project.BuiltWith}
                options={builtWithOptions}
                onChange={(BuiltWith) => update(index, { BuiltWith })}
              />
              <Field
                id={`project-${index}-Link`}
                label="Link"
                placeholder="https://github.com/..."
                required
                value={project.Link}
                onChange={(Link) => update(index, { Link })}
                onBlur={() => touch(index, "Link")}
                error={errorFor(index, "Link")}
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={project.frontPage}
                  onChange={(e) =>
                    update(index, { frontPage: e.target.checked })
                  }
                />
                Show on homepage
              </label>
            </div>
          ))}
        </div>

        <SaveBar
          onAdd={() => add(blankProject())}
          onSave={save}
          saving={saving}
          dirty={dirty}
          message={message}
          savedOk={savedOk}
          viewHref="/projects"
        />
      </div>
    </AdminLayout>
  );
}
