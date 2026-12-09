# portfolio

Persönliche Portfolio-Website von Jason Johnson – [a11myt.dev](https://www.a11myt.dev).

Next.js 16 (Pages Router) · React 19 · TypeScript · Tailwind CSS v4 · Upstash Redis · Vercel

## Features

- Single-Page-Startseite (Über mich / Erfahrung / Projekte) mit Hash-Navigation
- Zweisprachig (DE/EN), Hell-/Dunkel-Theme ohne Flackern beim Laden
- Projektübersicht unter `/projects`, Manifest-Seite unter `/manifest`
- Druckbarer Lebenslauf unter `/cv` (DE/EN, A4, aus Profil, Erfahrung, Ausbildung und den im Admin mit „Show on CV“ markierten Projekten; `noindex`)
- Kleines Admin-CMS unter `/admin` zum Pflegen von Profil, Erfahrung, Ausbildung und Projekten (Redis, Passwort-Login,
  auch am Handy bedienbar): Feldprüfung direkt am Feld, Warnung bei ungespeicherten Änderungen, Sortieren, Löschen mit Undo,
  Einträge zwischen Erfahrung und Ausbildung verschieben,
  Status-Anzeige (Redis/Seed), JSON-Backup zum Herunterladen und Wiederherstellen und optionale
  Zwei-Faktor-Anmeldung (TOTP mit Ersatzcodes)
- SEO: Meta-/OG-Tags, JSON-LD, `sitemap.xml`, `robots.txt`

## Lokal starten

```bash
npm ci
cp .env.example .env.local   # optional – ohne Redis greift der JSON-Seed in data/
npm run dev                  # http://localhost:3000
```

Ohne `REDIS_REST_URL`/`REDIS_REST_TOKEN` zeigt die Seite die Inhalte aus
`data/Experience.json` und `data/Projects.json`; Speichern im Admin-Panel
schlägt dann fehl. Hinweise zu `ADMIN_PASSWORD_HASH` (Dollarzeichen
escapen!) und `SESSION_SECRET` stehen in `.env.example`.

## Prüfen

```bash
npm run lint
npm test          # Vitest-Unit-Tests
npx tsc --noEmit
npm run build
npm run e2e       # Playwright-Browsertests gegen den Build
```

Die Vitest-Tests (`tests/`) decken Hilfsfunktionen (Auth, Validierung,
Datumsformat, Sortierung, Kontakt) und die API-Routen (`/api/admin/*`,
`/api/contact`, mit gemocktem Redis und `fetch`) ab. Die Playwright-Tests
(`e2e/`) prüfen im echten Browser Startseite, Sprache/Theme per Tastatur,
Hash-Navigation, Unterseiten, das Admin-Gate und den Admin-Ablauf (Login,
Feldfehler, Speichern → öffentliche Seite aktualisiert) sowie das
Kontaktformular (Versand, Honeypot, Rate-Limit, Fehler beim Mail-Anbieter).
Playwright startet dafür selbst `next start` auf Port 4310 mit einem
Wegwerf-Admin-Passwort, einen In-Memory-Ersatz für Upstash
(`e2e/fake-upstash.mjs`, Port 4311) und einen für Resend
(`e2e/fake-resend.mjs`, Port 4312) – kein echtes Redis, keine echten Mails.
Nach `npm run e2e` zeigt die lokale `.next`-Startseite den Kontaktbereich
(der Test regeneriert `/` mit Test-Env); `npm run build` setzt das zurück.

Zum Schluss vergleicht `e2e/visual.spec.ts` Ganzseiten-Screenshots der
Startseite (hell/dunkel × DE/EN) mit den Referenzbildern in
`e2e/visual.spec.ts-snapshots/`. Nach einer gewollten Layout-Änderung:
`npm run build && npm run e2e:update-snapshots`, die neuen PNGs ansehen und
mit committen. Die Referenzbilder gelten nur für Linux-Chromium.

## CI und Deploy

- **CI:** Eine fertige GitHub-Actions-Vorlage liegt in
  [`docs/ci/ci.yml`](./docs/ci/ci.yml) (lint, test, tsc, build, Playwright auf Node 24).
  Aktivieren mit `git mv docs/ci/ci.yml .github/workflows/ci.yml` – der Push
  braucht ein Token mit `workflow`-Scope.
- **Vercel-Deploy prüfen:** Jeder Push erzeugt ein Vercel-Deployment; der
  Status steht am Commit bzw. PR („Vercel – Preview“). Schlägt er fehl:
  `npx vercel inspect <deployment-url> --logs`. Die Node-Version kommt aus
  `engines.node` in `package.json` (24.x). Details zur Architektur stehen in [`CLAUDE.md`](./CLAUDE.md),
Ideen und Prioritäten in [`docs/ROADMAP.md`](./docs/ROADMAP.md).
