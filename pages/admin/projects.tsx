import { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/src/components/Admin/AdminLayout";
import TagPickerField from "@/src/components/Admin/TagPickerField";
import { GithubProject } from "@/src/types/Types";

export default function AdminProjects() {
  const [projects, setProjects] = useState<GithubProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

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
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/admin/projects", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(projects),
    });
    setSaving(false);
    setMessage(res.ok ? "Saved." : "Failed to save.");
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
                  className="text-sm text-red-400 hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-sm">
                  Year (MM-YYYY)
                  <input
                    value={project.Year}
                    onChange={(e) =>
                      updateProject(index, { Year: e.target.value })
                    }
                    className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  Name
                  <input
                    value={project.Name}
                    onChange={(e) =>
                      updateProject(index, { Name: e.target.value })
                    }
                    className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  Made at
                  <input
                    value={project.MadeAt}
                    onChange={(e) =>
                      updateProject(index, { MadeAt: e.target.value })
                    }
                    className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  Image path
                  <input
                    value={project.Image}
                    onChange={(e) =>
                      updateProject(index, { Image: e.target.value })
                    }
                    className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-sm">
                Description (DE)
                <textarea
                  value={project.Description.de}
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
                  value={project.Description.en}
                  onChange={(e) =>
                    updateDescription(index, "en", e.target.value)
                  }
                  rows={3}
                  className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                />
              </label>
              <TagPickerField
                label="Built with"
                value={project.BuiltWith}
                options={builtWithOptions}
                onChange={(tags) => updateBuiltWith(index, tags)}
              />
              <label className="flex flex-col gap-1 text-sm">
                Link
                <input
                  value={project.Link}
                  onChange={(e) =>
                    updateProject(index, { Link: e.target.value })
                  }
                  className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                />
              </label>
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
            <span className="text-sm text-[var(--color-text-tertiary)]">
              {message}
            </span>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
