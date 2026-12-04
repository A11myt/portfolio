# Roadmap

Ideen und bekannte Baustellen, grob priorisiert. Alles hier ist ein Vorschlag,
Produkt- und Inhaltsentscheidungen trifft Jason.

## P1 – Bugs / Qualität

- **Tests ausbauen:** Vitest-Unit-Tests für Auth, Validierung, Datumsformat und
  Sortierung gibt es (`npm test`). Fehlt noch: Playwright-Smoke-Test
  (Startseite lädt, Sprache/Theme umschalten, Hash-Navigation) und Tests für
  die API-Routen (Session-Check, 400 bei kaputtem Payload).
- **CI:** GitHub Action mit `npm ci && npm run lint && npm test && npx tsc --noEmit && npm run build`
  (braucht ein Token mit `workflow`-Scope, siehe TODO-Jason.md).

## P2 – Kleine Features

- Admin: Validierung beim Speichern (Pflichtfelder, `Year` im Format `MM-YYYY`).
- Admin: Vorschau-Link „Auf der Seite ansehen“ nach dem Speichern.
- Restliche hart codierte Farben (`text-blue-500` für Links in der
  Projekttabelle) auf `--color-*`-Variablen umstellen.
- `/projects`-Tabelle: `Year`-Spalte ist nur per Klick auf den Kopf sortierbar,
  ohne Tastaturbedienung (`<th>` statt `<button>`) – Barrierefreiheit.
- Projektbeschreibung „Portfolio“ erwähnt nur das Dark-Theme – es gibt jetzt
  auch ein Light-Theme (Inhalt, daher Jasons Entscheidung).

## P3 – Später

- Blog/Notizen-Bereich (z. B. Markdown wie beim Manifest).
- Kontaktformular statt nur Social-Links.
- Automatisches Ziehen von GitHub-Metadaten (Stars, letzter Commit) für Projekte.

## Erledigt (Dezember 2026)

- Aktiver Navigationspunkt springt nicht mehr beim Klick (Observer pausiert
  bis `scrollend`, Mittellinien-`rootMargin` statt 50-%-Schwelle).
- `<html lang>` folgt der gewählten Sprache (Default `de`).
- `/projects`: Datum in der gewählten Sprache, robuste `MM-YYYY`-Sortierung,
  Technologien kommagetrennt.
- Admin-API trimmt Namen/Tags beim Speichern; strengere Payload-Prüfung.
- Karten nutzen `--color-*`-Variablen statt `text-gray-400`/`border-blue-600`.
- Vitest-Setup mit ersten Unit-Tests.
