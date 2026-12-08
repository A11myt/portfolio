import AdminLayout from "@/src/components/Admin/AdminLayout";
import Field from "@/src/components/Admin/Field";
import SaveBar from "@/src/components/Admin/SaveBar";
import SocialIcon from "@/src/components/SocialIcon";
import { useAdminDocument } from "@/src/components/Admin/useAdminDocument";
import { validateProfile } from "@/src/lib/contentRules";
import { normalizeProfile } from "@/src/lib/validation";
import { SOCIAL_LABELS } from "@/src/lib/profile";
import {
  Profile,
  SOCIAL_PLATFORMS,
  SocialLink,
  SocialPlatform,
} from "@/src/types/Types";

const LANGS = [
  { key: "de", label: "DE" },
  { key: "en", label: "EN" },
] as const;

const sectionClass =
  "flex flex-col gap-2 rounded border border-[var(--color-border)] bg-[var(--color-surface)]/50 p-4";
const smallButton =
  "cursor-pointer rounded border border-[var(--color-border)] px-2 py-1 text-xs hover:border-[var(--color-accent)]/50 disabled:cursor-not-allowed disabled:opacity-40";

export default function AdminProfile() {
  const { value, loadState, dirty, saving, message, savedOk, update, touch, errorFor, save } =
    useAdminDocument<Profile>({
      endpoint: "/api/admin/profile",
      validate: validateProfile,
      normalize: normalizeProfile,
    });

  if (loadState !== "ready" || !value) {
    return (
      <AdminLayout title="Profile">
        {loadState === "error" ? (
          <p role="alert">Could not load the profile. Reload the page or log in again.</p>
        ) : (
          <p>Loading...</p>
        )}
      </AdminLayout>
    );
  }

  const profile = value;
  const setBilingual = (
    field: "Title" | "Tagline" | "About",
    lang: "de" | "en",
    text: string,
  ) => update((p) => ({ ...p, [field]: { ...p[field], [lang]: text } }));

  const setSocials = (fn: (links: SocialLink[]) => SocialLink[]) =>
    update((p) => ({ ...p, Socials: fn(p.Socials) }));

  const unused = SOCIAL_PLATFORMS.filter(
    (platform) => !profile.Socials.some((link) => link.Platform === platform),
  );

  const moveLink = (index: number, delta: -1 | 1) =>
    setSocials((links) => {
      const target = index + delta;
      if (target < 0 || target >= links.length) return links;
      const next = [...links];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  return (
    <AdminLayout title="Profile" dirty={dirty}>
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold">Profile</h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Name, title, tagline, “About” text and social links on the homepage.
          </p>
        </div>

        <section className={sectionClass} aria-labelledby="profile-basics">
          <h2 id="profile-basics" className="text-lg font-semibold">
            Header
          </h2>
          <Field
            id="profile-Name"
            label="Name"
            required
            value={profile.Name}
            onChange={(Name) => update((p) => ({ ...p, Name }))}
            onBlur={() => touch("Name")}
            error={errorFor("Name")}
          />
          <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {LANGS.map(({ key, label }) => (
              <Field
                key={key}
                id={`profile-Title-${key}`}
                label={`Title (${label})`}
                required
                placeholder="Full Stack Developer"
                value={profile.Title[key]}
                onChange={(text) => setBilingual("Title", key, text)}
                onBlur={() => touch(`Title.${key}`)}
                error={errorFor(`Title.${key}`)}
              />
            ))}
            {LANGS.map(({ key, label }) => (
              <Field
                key={key}
                id={`profile-Tagline-${key}`}
                label={`Tagline (${label}, optional)`}
                value={profile.Tagline[key]}
                onChange={(text) => setBilingual("Tagline", key, text)}
              />
            ))}
          </div>
        </section>

        <section className={sectionClass} aria-labelledby="profile-about">
          <h2 id="profile-about" className="text-lg font-semibold">
            About
          </h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Leave an empty line between paragraphs.
          </p>
          {LANGS.map(({ key, label }) => (
            <Field
              key={key}
              id={`profile-About-${key}`}
              label={`About (${label})`}
              required
              multiline
              rows={10}
              value={profile.About[key]}
              onChange={(text) => setBilingual("About", key, text)}
              onBlur={() => touch(`About.${key}`)}
              error={errorFor(`About.${key}`)}
            />
          ))}
        </section>

        <section className={sectionClass} aria-labelledby="profile-socials">
          <h2 id="profile-socials" className="text-lg font-semibold">
            Social links
          </h2>
          {profile.Socials.length === 0 && (
            <p className="text-sm text-[var(--color-text-secondary)]">
              No links - the icon row on the homepage is hidden.
            </p>
          )}
          <ul className="flex flex-col gap-3">
            {profile.Socials.map((link, index) => {
              const urlField = `Socials.${index}.Url`;
              return (
                <li key={index} className="flex flex-wrap items-start gap-2">
                  <div className="flex flex-col gap-1 text-sm">
                    <label htmlFor={`profile-social-${index}-Platform`}>Platform</label>
                    <div className="flex items-center gap-2">
                      <SocialIcon platform={link.Platform} className="h-5 w-5" />
                      <select
                        id={`profile-social-${index}-Platform`}
                        value={link.Platform}
                        onChange={(e) =>
                          setSocials((links) =>
                            links.map((l, i) =>
                              i === index
                                ? { ...l, Platform: e.target.value as SocialPlatform }
                                : l,
                            ),
                          )
                        }
                        className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1"
                      >
                        {SOCIAL_PLATFORMS.map((platform) => (
                          <option key={platform} value={platform}>
                            {SOCIAL_LABELS[platform]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="min-w-60 flex-1">
                    <Field
                      id={`profile-social-${index}-Url`}
                      label="URL"
                      required
                      placeholder="https://"
                      value={link.Url}
                      onChange={(Url) =>
                        setSocials((links) =>
                          links.map((l, i) => (i === index ? { ...l, Url } : l)),
                        )
                      }
                      onBlur={() => touch(urlField)}
                      error={errorFor(urlField)}
                    />
                  </div>
                  <div className="flex gap-1 pt-6">
                    <button
                      type="button"
                      className={smallButton}
                      disabled={index === 0}
                      onClick={() => moveLink(index, -1)}
                      aria-label={`Move ${SOCIAL_LABELS[link.Platform]} up`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={smallButton}
                      disabled={index === profile.Socials.length - 1}
                      onClick={() => moveLink(index, 1)}
                      aria-label={`Move ${SOCIAL_LABELS[link.Platform]} down`}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={smallButton}
                      onClick={() =>
                        setSocials((links) => links.filter((_, i) => i !== index))
                      }
                      aria-label={`Remove ${SOCIAL_LABELS[link.Platform]}`}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {unused.length > 0 && (
            <div>
              <button
                type="button"
                className="cursor-pointer rounded border border-[var(--color-border)] px-3 py-2 text-sm hover:border-[var(--color-accent)]/50"
                onClick={() =>
                  setSocials((links) => [...links, { Platform: unused[0], Url: "" }])
                }
              >
                + Add link
              </button>
            </div>
          )}
        </section>

        <SaveBar
          onSave={save}
          saving={saving}
          dirty={dirty}
          message={message}
          viewHref="/#about"
          savedOk={savedOk}
          saveLabel="Save"
        />
      </div>
    </AdminLayout>
  );
}
