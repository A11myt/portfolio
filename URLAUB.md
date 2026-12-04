# Urlaubsvorhaben: Admin-CMS alltagstauglich + E2E-abgesichert

Branch: `claude/urlaub-20261204` · ein großer Draft-PR am Ende.

## Ziel

Das Admin-CMS ist das Werkzeug, mit dem Jason die Seite „ohne Redeploy pflegen“
soll (Vision). Heute nimmt es fast jede Eingabe hin, verliert ungespeicherte
Änderungen kommentarlos, kennt kein Sortieren und keine Sicherung, und nichts
davon ist im Browser getestet. Nach dem Urlaub soll gelten:

- Fehler (Pflichtfelder, `Year` = `MM-YYYY`, kaputte Pfade/Links) stehen direkt
  am Feld, und der Server lehnt dieselben Fälle ab (eine Regelquelle).
- Ungespeicherte Änderungen gehen nicht verloren, nach dem Speichern führt ein
  Link direkt zur öffentlichen Seite.
- Einträge lassen sich umsortieren, Löschen ist rückgängig machbar.
- Inhalte lassen sich als JSON sichern/wiederherstellen.
- Eine Playwright-Suite (`npm run e2e`) prüft öffentliche Seite **und** Admin
  ohne echtes Redis (Fake-Upstash-Server).

## Warum

Achsen aus dem Dashboard: Alltag ?→4, Qualität 3→4, Wartbarkeit ?→4,
Sicherheit ?→4. Deckt die offenen Todos `7d35f2` (Feldvalidierung),
`b96436`/`04fd53` (Playwright-Smoke als `npm run e2e`) ab.

## Meilensteine

- [x] **1. Feldvalidierung** – gemeinsames Regelmodul (`src/lib/contentRules.ts`)
      für Client und Server, Fehler direkt am Feld, „Save All“ blockiert bei
      Fehlern, API liefert 400 mit Feldfehlern. Unit-Tests.
- [x] **2. Playwright-Smoke (`npm run e2e`)** – Startseite lädt ohne
      Konsolenfehler, Sprache/Theme per Tastatur, Hash-Navigation,
      `/admin` → Login-Redirect. In `docs/ci/ci.yml` aufnehmen.
- [x] **3. Admin-E2E mit Fake-Upstash** – kleiner lokaler HTTP-Server, der die
      Upstash-REST-Befehle `GET`/`SET` nachbildet; Test: Login, Feldfehler,
      Speichern, Änderung erscheint auf der öffentlichen Seite.
- [x] **4. Kein Datenverlust beim Bearbeiten** – „Ungespeichert“-Anzeige,
      Warnung bei Seitenwechsel/Tab schließen, Server-Fehlertexte sichtbar,
      nach Speichern „Auf der Seite ansehen“-Link.
- [x] **5. Sortieren & sicheres Löschen** – Einträge hoch/runter schieben,
      Löschen mit „Rückgängig“, einklappbare Karten mit Kurzfassung.
- [x] **6. Sicherung & Status** – Dashboard zeigt, ob Redis konfiguriert ist
      und ob Inhalte aus Redis oder dem Seed kommen; JSON-Export und -Import
      (Import läuft durch dieselbe Validierung).

## Risiken

- Playwright braucht Chromium; auf der Box vorhanden, in CI muss
  `npx playwright install --with-deps chromium` laufen (mehr CI-Zeit).
- Strengere Server-Validierung: Falls Jasons Live-Daten in Redis Regeln
  verletzen, schlägt „Save All“ fehl, bis die markierten Felder korrigiert
  sind. Die Fehler stehen am Feld, also behebbar; die Regeln sind bewusst
  locker (siehe Fragen).
- Fake-Upstash bildet nur die genutzten Befehle nach; ändert sich das
  Protokoll von `@upstash/redis`, muss der Fake nachziehen.
- Wiederherstellen ist nicht atomar (zwei PUTs: erst Experience, dann
  Projects). Die Datei wird vorher komplett geprüft, ein Abbruch dazwischen
  ist also nur bei Netz-/Redis-Ausfall möglich; die Meldung sagt dann, was
  schon wiederhergestellt ist.

## Fragen an Jason

- **Pflichtfelder (Annahme, leicht änderbar in `src/lib/contentRules.ts`):**
  Projekte: `Name`, `Year` (`MM-YYYY`), `Link` (http/https) Pflicht;
  Beschreibung DE+EN nur Pflicht, wenn „Show on homepage“ an ist (einige
  Seed-Projekte haben leere Texte). `Made at`, `Image` optional; `Image` muss
  mit `/` oder `http(s)://` beginnen. Erfahrung: `Company`, `Belonging`,
  Beschreibung DE+EN Pflicht; Zeugnis-PDF optional, muss mit `/` beginnen.
  Passt das?
- **Backup vor dem Wiederherstellen:** Aktuell muss man selbst vorher
  „Download backup“ klicken. Soll der Restore automatisch erst den aktuellen
  Stand herunterladen? (Annahme: nein, Hinweis im Text reicht.)
- Sollen die Admin-Texte deutsch werden? Aktuell ist das Admin-UI englisch,
  neue Texte folgen dem (Annahme).

## Stand

**Lauf 1 (2026-12-04):** Plan geschrieben. Meilenstein 1 fertig: Regeln in
`src/lib/contentRules.ts` (`validateJob`/`validateProject`, liefern
`{ feld: fehlertext }`), Formularfelder über `src/components/Admin/Field.tsx`
mit `aria-invalid`/`aria-describedby`, Fehler erscheinen nach dem ersten
Speicherversuch bzw. nach Verlassen des Feldes; die Admin-API antwortet bei
Regelverstößen mit 400 + `{ error, fieldErrors }`. Neue Farbvariable
`--color-danger` (statt hartem `red-400`, das auf Hell zu blass war). Ein
Unit-Test stellt sicher, dass der JSON-Seed alle Regeln erfüllt. Im Browser
geprüft (Login mit Test-Hash, Feldfehler, Fokus aufs erste Fehlerfeld).

Meilenstein 2 fertig: `@playwright/test` 1.65.2 (passt zum Chromium 1255 im
Box-Cache), `playwright.config.ts` startet `next start` auf Port 4310 mit
Wegwerf-Admin-Passwort, `e2e/public.spec.ts` mit 14 Tests (Startseite ohne
Konsolenfehler, Sprache/Theme per Tastatur inkl. Reload, `?lang=en`,
Sektions-Navigation + Deep-Link, `/projects` sortieren, Rechtsseiten,
`/manifest`, 404, Admin-Redirect/401/falsches Passwort). 3× wiederholt ohne
Flake. Dabei behoben: Die Sektions-Navigation waren `<li onClick>` (nicht per
Tastatur erreichbar) – jetzt `<nav>` mit echten `<a href="#…">` und
`aria-current`. CI-Vorlage installiert Chromium und lädt bei Fehlern den
Report hoch.
Stolperstein: `npm run e2e` braucht vorher `npm run build` (bewusst, damit
gegen den Produktionsbuild getestet wird).

Meilenstein 3 fertig: `e2e/fake-upstash.mjs` (In-Memory, base64 wie das
Original, mit dem echten `@upstash/redis`-Client geprüft), von Playwright
mitgestartet. `e2e/admin.spec.ts`: Login/Logout, Feldfehler (inkl.
`aria-describedby` und Fokus), Speichern → Store + `/projects` + Startseite
aktualisiert, neuer Erfahrungseintrag übersteht Reload. Gegenprobe: ohne
`res.revalidate("/projects")` wird der Test rot. `afterAll` schreibt den Seed
zurück, damit im `.next`-Cache keine Testdaten hängen bleiben (geprüft).
Gesamt: 18 E2E-Tests, ~10 s.

Meilenstein 4 fertig: Gemeinsamer Hook `useAdminCollection` (vorher war die
Lade-/Speicherlogik in beiden Seiten doppelt) und `SaveBar` (klebt unten,
„Unsaved changes“, Status als `role="status"`, „View on site ↗“ nach dem
Speichern). Sidebar-Links und Logout fragen bei ungespeicherten Änderungen
nach, Tab schließen/Reload löst die Browser-Warnung aus. Lade-Fehler zeigen
eine Meldung statt eines leeren Editors (vorher: Absturz bei `.map` auf einem
Fehlerobjekt). Abgelaufene Sitzung: Änderungen bleiben, Meldung erklärt das
Vorgehen. Nach dem Speichern übernimmt das Formular die getrimmten Werte.
4 neue E2E-Tests (insgesamt 22), 3× hintereinander grün.
Stolperstein: `--repeat-each` mit mehreren Workern auf `admin.spec.ts` teilt
sich den Fake-Store und ist daher nicht aussagekräftig (im Kommentar notiert).

Meilenstein 5 fertig: `EntryCard` (einklappbar, Kurzfassung Name + Jahr bzw.
Firma + Zeitraum, ↑/↓, Delete; Karten mit sichtbaren Fehlern gehen beim
Speichern automatisch auf), „Collapse all/Expand all“, Löschen mit „Undo“ in
der Speicherleiste. Der Hook führt jetzt stabile IDs je Eintrag, damit Fokus,
„touched“ und Auf/Zu beim Verschieben am Eintrag bleiben. Dabei gefunden und
behoben: Landet ein Eintrag ganz oben, wird sein ↑ deaktiviert und der Fokus
fiel auf `<body>` – jetzt springt er auf ↓. 3 neue E2E-Tests (insgesamt 25,
3× grün). „Log out“ in der Sidebar hat jetzt lesbaren Kontrast.

Meilenstein 6 fertig: `GET /api/admin/status` (`getContentStatus` in
`src/lib/content.ts`: Redis verbunden / nicht konfiguriert / nicht erreichbar,
je Bereich Anzahl + Quelle Redis oder Seed) und `GET /api/admin/backup`
(JSON-Download `portfolio-content-JJJJ-MM-TT.json`). Wiederherstellen im
Dashboard: Datei wählen → `parseBackup` (`src/lib/backup.ts`) prüft Format,
Version und dieselben Inhaltsregeln → Vorschau mit Anzahlen → „Restore this
backup“ schickt beide Listen über die normalen PUT-Routen (also gleiche
Prüfung + Revalidierung). Unit-Tests für das Backup-Format und die neuen
Routen (77 gesamt), 3 neue E2E-Tests (28 gesamt, 2× grün).

Nachtrag Review: Wird während eines laufenden Speicherns weiter editiert,
bleiben diese Änderungen jetzt erhalten (vorher hätte das Übernehmen der
getrimmten Werte sie überschrieben bzw. bei neuem Eintrag abstürzen lassen).

**Vorhaben komplett.** Offen sind nur die Fragen oben. Ideen für später (nicht
Teil dieses Vorhabens): Kontaktformular im Browser testen (Resend-Fake),
Admin-Texte auf Deutsch, Bild-Upload statt Pfad eintippen.
