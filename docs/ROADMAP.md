# Roadmap

Ideen und bekannte Baustellen, grob priorisiert. Alles hier ist ein Vorschlag,
Produkt- und Inhaltsentscheidungen trifft Jason.

## P1 – Bugs / Qualität

- **Aktiver Navigationspunkt springt beim Klick.** Nach Klick auf „Projekte“
  ist in der Sidebar kurz bzw. dauerhaft „Erfahrung“ markiert, während die URL
  `#projects` zeigt. Ursache: Während des Smooth-Scrolls feuert der
  `IntersectionObserver` für die durchlaufenen Sections, und der 300-ms-Timeout
  in `handleItemClick` schreibt danach wieder `#projects` in die URL. Lösung:
  Observer während programmgesteuertem Scrollen pausieren (z. B. Flag bis
  `scrollend`) und den Timeout entfernen. Außerdem erreicht eine lange
  `#projects`-Section bei `threshold: 0.5` auf kleinen Viewports evtl. nie 50 %.
- **Leerzeichen in Projektnamen** im Seed (`" AstronvimV4"`, `" Darknord"`).
  Live-Daten liegen in Redis – im Admin-Panel korrigieren; optional beim
  Speichern (`PUT /api/admin/projects`) Strings trimmen.
- **Tests:** Kein Test-Setup. Sinnvoller Einstieg: Vitest für
  `src/lib/auth.ts`, `src/utils/DateConverter.tsx` und die `MM-YYYY`-Sortierung
  in `pages/projects/index.tsx`; Playwright-Smoke-Test (Startseite lädt,
  Sprache/Theme umschalten, Hash-Navigation).
- **CI:** GitHub Action mit `npm ci && npm run lint && npx tsc --noEmit && npm run build`.

## P2 – Kleine Features

- Admin: Validierung beim Speichern (Pflichtfelder, `Year` im Format `MM-YYYY`).
- Admin: Vorschau-Link „Auf der Seite ansehen“ nach dem Speichern.
- `lang`-Attribut von `<html>` an die gewählte Sprache koppeln (aktuell fest `en`)
  – hilft Screenreadern und SEO bei deutschem Inhalt.
- Hart codierte Farben (`text-gray-400`, `border-blue-600/50` in `Card.tsx`)
  auf `--color-*`-Variablen umstellen, damit das Light-Theme konsistent ist.
- Projektbeschreibung „Portfolio“ erwähnt nur das Dark-Theme – es gibt jetzt
  auch ein Light-Theme (Inhalt, daher Jasons Entscheidung).

## P3 – Später

- Blog/Notizen-Bereich (z. B. Markdown wie beim Manifest).
- Kontaktformular statt nur Social-Links.
- Automatisches Ziehen von GitHub-Metadaten (Stars, letzter Commit) für Projekte.
