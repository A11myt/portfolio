# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Jason Johnson's personal portfolio site — a Next.js (Pages Router) + TypeScript + Tailwind CSS v4 single-page site, deployed on Vercel.

## Commands

```bash
npm run dev      # start dev server (next dev)
npm run build    # production build
npm run start    # serve production build
npm run lint     # eslint . (flat config in eslint.config.mjs, extends eslint-config-next core-web-vitals + typescript)
npm test         # vitest run (unit tests in tests/, config in vitest.config.mts)
```

Tests use Vitest (node environment, `@/` alias configured in `vitest.config.mts`) and cover pure helpers (`src/lib/auth.ts`, `src/lib/validation.ts`, `src/utils/DateConverter.tsx`, `src/utils/projectYear.ts`, `src/lib/contact.ts`) plus the API route handlers (`tests/api-admin.test.ts`, `tests/api-contact.test.ts`): handlers are called directly with the fake `req`/`res` from `tests/helpers/apiMocks.ts` (records status/json/headers/`revalidate`), `@/src/lib/content` is `vi.mock`ed and `fetch` is stubbed — no network or Redis. There are no component or E2E tests yet. A ready-to-enable GitHub Actions workflow lives in `docs/ci/ci.yml` (it can't be pushed to `.github/workflows/` without a token with `workflow` scope). Next.js 16 removed `next lint`, so the `lint` script calls ESLint directly. `eslint.config.mjs` pins `settings.react.version` because `eslint-plugin-react`'s auto-detection crashes under ESLint 10 — keep that pin when touching the config.

## Verify

Run all four before reporting a change as done; all must pass cleanly:

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```

For UI changes, also `npx next start -p <port>` and check the page with Playwright (screenshot + console errors). The `_vercel/insights` / `_vercel/speed-insights` 404s are expected locally and can be ignored.

## Architecture

**Pages Router, not App Router.** Routes live in `pages/`, not `app/`. `pages/_app.tsx` wraps every page in `ThemeProvider` → `LanguageProvider` → `MouseGlow` (a cursor-following glow effect), Vercel `SpeedInsights`, and `Analytics`. `pages/_document.tsx` sets `<html lang="de">` (matching the default language; `LanguageProvider` updates `document.documentElement.lang` on the client) and injects a blocking inline script that stamps `data-theme` on `<html>` before hydration (see Theming below).

**Single-page layout with hash-based sections.** `pages/index.tsx` is the whole homepage: a sticky `Owner` sidebar (`src/components/Home/Owner.tsx`) next to stacked `<section>`s (`About`, `Experience`, `Projects` — all under `src/components/Home/`) plus an optional `Contact` section) rendered inline on one scrollable page, not separate routes. Navigation between sections is done by scrolling to `id`s (`#about`, `#experience`, `#projects`, `#contact`) and syncing the URL hash via an `IntersectionObserver`, not via routing. When editing this scroll/hash-sync logic, note: the observer uses `rootMargin: "-50% 0px -50% 0px"` (a section is active while it crosses the viewport's centre line, which also works for sections taller than the viewport); it is deliberately kept idle for two `requestAnimationFrame` ticks after `observe()` to skip the synchronous initial intersection callback batch; and `handleItemClick` pauses it (`programmaticScroll` ref) until `scrollend` on the scroll container (with a timeout fallback) so a smooth scroll past other sections doesn't steal the highlight.

**Manual, non-library i18n, backed by a shared context.** There is no i18n framework. Language is `"de" | "en"` (the `Language` type in `src/types/Types.tsx`). `src/context/LanguageContext.tsx` (`LanguageProvider`/`useLanguage`) is the single source of truth — it resolves the initial language from `?lang=` (wins on first load) or else `localStorage`, defaulting to `"de"`, and persists any change back to `localStorage`. Call `useLanguage()` in pages (see `pages/index.tsx`, `pages/projects/index.tsx`) rather than re-deriving language from `router.query` locally. Each component still keeps its own `labelStore = { de: [...], en: [...] }` object (UI chrome strings) and/or renders full separate `De()`/`En()` blocks for prose (see `src/components/Home/About.tsx`) — that per-component pattern is unchanged, only the top-level state moved into context. Content data files (`data/Experience.json`, `data/Projects.json`) store bilingual copy per-item as `Description: { de: string, en: string }`. When adding user-facing text, follow whichever of these two patterns the surrounding file already uses — don't introduce a third.

**Theming: `useTheme()` + CSS custom properties, not Tailwind dark: classes.** `src/context/ThemeContext.tsx` (`ThemeProvider`/`useTheme`) tracks `Theme = "light" | "dark"` (`src/types/Types.tsx`), persists it to `localStorage`, and reflects it as `data-theme="light"|"dark"` on `document.documentElement`. To avoid a flash of the wrong theme, `pages/_document.tsx` inlines a synchronous script that reads `localStorage`/`prefers-color-scheme` and sets that same attribute *before* React hydrates; `ThemeContext`'s initial state is read back from that attribute rather than hardcoded, so the two stay in sync. `styles/globals.css` defines the actual palette as CSS variables on `:root` (dark, the default) and re-declares them under `:root[data-theme="light"]` — components never branch on `theme` for colors, they just reference the variable (e.g. `text-[var(--color-text-primary)]`, `bg-[var(--color-surface)]/50`, `border-[var(--color-accent)]`). `src/components/ThemeToggle.tsx` is the sun/moon toggle button (used in `pages/index.tsx`, `pages/projects/index.tsx` and `LegalPageLayout` next to `src/components/LanguageToggle.tsx`, the DE/EN `<button>` — interactive controls must be real buttons, not clickable `<svg>`s); it gates the icon behind a `mounted` flag so the server-rendered icon never diffs against the client's resolved theme. When adding new UI, use the existing `--color-*` variables (see `styles/globals.css` for the full list) instead of hardcoded hex — the old fixed dark-hex-only palette has been replaced by this token set.

**Content lives in `data/*.json` (seed) + Redis (live), typed by `src/types/Types.tsx`.** Experience and Projects content is editable through the admin panel and persisted in Redis — see Admin panel below. `data/Experience.json` and `data/Projects.json` remain in the repo permanently as the fallback seed (used until an admin save happens, or whenever Redis is unset/unreachable), not dead files.
- `Job[]` (from Redis via `getExperience()`, seeded from `data/Experience.json`) is rendered by `Experience.tsx` + `JobCard` (in `src/components/Card.tsx`) + `Modal.tsx` for the expanded view.
- `GithubProject[]` (from Redis via `getProjects()`, seeded from `data/Projects.json`) is rendered by `Projects.tsx` (homepage, filtered to `frontPage: true` only) + `ProjectCard`, and by `pages/projects/index.tsx` (full sortable table of all projects, sorted via `sortProjectsByYear` in `src/utils/projectYear.ts`, which parses `Year` as `"MM-YYYY"` and puts malformed values last).
- Both `Experience.tsx`/`Projects.tsx` (Home) and `pages/index.tsx`/`pages/projects/index.tsx` take this data as **props from `getStaticProps`**, not as a direct JSON import — don't reintroduce `import data from "@/data/*.json"` in these components.
- `data/arch_ricing_manifest_v2.md` is read server-side via `fs.readFileSync` in `pages/manifest/index.tsx`'s `getStaticProps` and rendered with `react-markdown` using a custom themed `components` map (do not switch this to client-side fetching). Not part of the admin panel/CMS — it's still a static file.
- `data/manifest.json` is not imported anywhere in the codebase currently.

**Admin panel + auth (`pages/admin/*`, `pages/api/admin/*`).** A private, single-owner CMS for editing Experience/Projects content — see `src/lib/content.ts` for the Redis-backed read/write helpers (`getExperience`/`saveExperience`/`getProjects`/`saveProjects`) and `src/lib/auth.ts` for session helpers (`createSessionCookie`/`verifySessionToken`/`getSessionTokenFromCookieHeader`).
- **Storage:** `@upstash/redis`, constructed from `process.env.REDIS_REST_URL`/`REDIS_REST_TOKEN` (custom var names, not any provider's auto-injected ones — see `.env.example`). Two keys hold the whole content model: `content:experience` → `Job[]`, `content:projects` → `GithubProject[]`. `getExperience`/`getProjects` fall back to the bundled JSON seed on any Redis error or missing config — the public site must never hard-depend on Redis being configured.
- **Auth:** a single admin password. `ADMIN_PASSWORD_HASH` (bcrypt) and `SESSION_SECRET` (JWT signing key) are required env vars — see `.env.example`, including an important gotcha: Next's env loader expands unescaped `$` as variable references, which silently corrupts bcrypt hashes (`$2b$10$...`) unless every `$` is escaped as `\$`. Login (`pages/api/admin/login.ts`) sets an httpOnly `admin_session` JWT cookie (7-day expiry, `jose`); logout (`pages/api/admin/logout.ts`) clears it.
- **Gating:** `proxy.ts` (root — Next.js 16 renamed the old `middleware.ts` convention; the exported function is `proxy`, not `middleware`) matches `/admin/:path*` and `/api/admin/:path*`, allow-listing only `/admin/login`, `/api/admin/login`, `/api/admin/logout`; everything else requires a valid session cookie (redirects pages to `/admin/login`, 401s API routes). The `experience`/`projects` API routes independently re-verify the session too (defense in depth), validate the payload with `isValidJobs`/`isValidProjects` and trim single-line fields/tag lists via `normalizeJobs`/`normalizeProjects` (all in `src/lib/validation.ts`) before saving.
- **Editing UI:** `pages/admin/experience.tsx` / `pages/admin/projects.tsx` fetch the current array client-side, edit it in local state, and `PUT` the **whole array back** on "Save All" (no per-row endpoints — keep this whole-array-replace pattern for any new admin field). A successful `PUT` calls Next's on-demand `res.revalidate(...)` on the affected public page(s) so edits go live immediately without a redeploy (both public pages use `getStaticProps` with `revalidate: 3600` as a safety-net fallback, not as the primary update path).
- **Layout:** every `/admin/*` page except `/admin/login` renders through `src/components/Admin/AdminLayout.tsx`, a persistent sidebar (Dashboard/Experience/Projects nav + Log out) wrapping the page content — new admin pages should use it too rather than rolling their own header/back-link.

**Contact section (`src/components/Home/Contact.tsx`, `pages/api/contact.ts`, `src/lib/contact.ts`).** Fully env-driven: `getStaticProps` in `pages/index.tsx` passes `getContactConfig()` (`src/lib/contactConfig.ts`). `CONTACT_PUBLIC_EMAIL` shows a `mailto:` link; the form only renders when `RESEND_API_KEY` + `CONTACT_TO_EMAIL` + `CONTACT_FROM_EMAIL` are set (the API route returns 503 otherwise). With none set, the section and its nav item are hidden. The API route has a honeypot field (`website`), a fixed-window rate limit (5/h per SHA-256-hashed IP, in Redis key `ratelimit:contact:*`, falling back to a per-instance in-memory map), and validates/trims via `validateContactMessage` (rejects CR/LF in name/email). Mail is sent through Resend's REST API with `fetch` — no SDK dependency.

**Legal pages (`/impressum`, `/privacy`).** Bilingual via `useLanguage()` + `De()`/`En()` blocks, rendered through `src/components/Legal/LegalPageLayout.tsx` (back link, theme/language toggles, footer). `src/components/Legal/LegalLinks.tsx` is the footer nav linking both pages — include it in the footer of every public page. Unfinished legal copy is wrapped in `<Placeholder>` (visibly marked); both pages are `noindex` and left out of the sitemap until the real texts are in (see `TODO-Jason.md`). Never write legal text yourself — only insert what Jason provides.

**Styling:** Tailwind v4 via `@tailwindcss/postcss` (config lives in `postcss.config.mjs`, no `tailwind.config.*` file — Tailwind v4 uses CSS-based config in `styles/globals.css`). Colors are the `--color-*` CSS custom properties described under Theming above, referenced via Tailwind arbitrary values (`text-[var(--color-text-primary)]`) rather than semantic Tailwind color tokens or hardcoded hex — see Theming for how light/dark resolves.

**Path alias:** `@/*` maps to the repo root (see `tsconfig.json`), so imports are written as `@/src/...` or `@/data/...`.

**Static assets:** reference PDFs (`EmployeeReferences` in `Experience.json`) and project images live under `public/documents` and `public/images` respectively and are referenced by root-relative path.
