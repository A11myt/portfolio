# portfolio

Persönliche Portfolio-Website von Jason Johnson – [jjohnsonportfolio.de](https://www.jjohnsonportfolio.de).

Next.js 16 (Pages Router) · React 19 · TypeScript · Tailwind CSS v4 · Upstash Redis · Vercel

## Features

- Single-Page-Startseite (Über mich / Erfahrung / Projekte) mit Hash-Navigation
- Zweisprachig (DE/EN), Hell-/Dunkel-Theme ohne Flackern beim Laden
- Projektübersicht unter `/projects`, Manifest-Seite unter `/manifest`
- Kleines Admin-CMS unter `/admin` zum Pflegen von Erfahrung und Projekten (Redis, Passwort-Login)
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
```

Die Unit-Tests (Vitest, `tests/`) decken Hilfsfunktionen ab (Auth, Validierung, Datumsformat, Sortierung); Komponenten- und E2E-Tests fehlen noch. Details zur Architektur stehen in [`CLAUDE.md`](./CLAUDE.md),
Ideen und Prioritäten in [`docs/ROADMAP.md`](./docs/ROADMAP.md).
