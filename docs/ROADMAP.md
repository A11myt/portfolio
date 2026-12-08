# Roadmap

Ideen und bekannte Baustellen, grob priorisiert. Alles hier ist ein Vorschlag,
Produkt- und Inhaltsentscheidungen trifft Jason.

## P1 – Bugs / Qualität

- **Tests ausbauen:** Vitest (`npm test`) und Playwright (`npm run e2e`, inkl.
  Admin-Ablauf mit Fake-Upstash und Kontaktformular mit Fake-Resend) gibt es.
  Visueller Screenshot-Vergleich gibt es für Startseite (auch Mobil),
  `/projects`, Lebenslauf (auch mit Ausbildung) und Rechtsseiten; fehlt noch: Komponenten-Tests, Referenzbilder
  vom CI-Runner (damit `visual` auch in der CI laufen kann).
- **CI:** Vorlage liegt in `docs/ci/ci.yml`, muss nur nach
  `.github/workflows/` verschoben werden (Token mit `workflow`-Scope, siehe
  TODO-Jason.md).

- **Sicherheit, nächster Schritt:** Passkeys (WebAuthn) als Alternative zu
  TOTP prüfen (braucht vermutlich eine Abhängigkeit wie `@simplewebauthn`,
  Speicherung der Credentials in Redis).

## P2 – Kleine Features

- Projektbeschreibung „Portfolio“ erwähnt nur das Dark-Theme – es gibt jetzt
  auch ein Light-Theme (Inhalt, daher Jasons Entscheidung).

## P3 – Später

- Blog/Notizen-Bereich (z. B. Markdown wie beim Manifest).
- Automatisches Ziehen von GitHub-Metadaten (Stars, letzter Commit) für Projekte.

## Erledigt (Dezember 2026)

- Ausbildung als eigener Inhaltsbereich (`content:education`): Admin-Editor,
  Abschnitt auf der Startseite und im Lebenslauf, nur sichtbar mit Einträgen.
  Einträge lassen sich per Knopf zwischen Erfahrung und Ausbildung
  verschieben; ein Dialog fragt nur ab, was dem Ziel noch fehlt.
- Profil im Admin: Sprachkenntnisse (Block „Sprachen“ im Lebenslauf,
  `knowsLanguage` im JSON-LD) und Schalter „Ausbildung vor Erfahrung“
  (Startseite, Navigation, Lebenslauf). Beides optional, Standard wie bisher.
- Admin-Formulare: Fehlerzeile reserviert ihren Platz (kein Wegspringen des
  Buttons darunter), Admin am Handy bedienbar (Leiste oben statt Seitenleiste).
- 2FA-Einrichtung zeigt einen QR-Code (Einrichtung am Desktop: Handy-App
  scannt den Bildschirm). Eigener QR-Encoder ohne Laufzeit-Abhängigkeit,
  als SVG gerendert (CSP-konform); Unit-Tests und E2E-Test decodieren den
  Code mit einem unabhängigen Leser (`jsqr`) und vergleichen ihn mit dem
  `otpauth://`-Link.

- Optionale Zwei-Faktor-Anmeldung (TOTP) für den Admin: Einrichtung im
  Dashboard mit jeder Authenticator-App (Schlüssel + `otpauth://`-Link), 10
  Ersatzcodes (nur als Hash gespeichert, je einmal gültig, neu erzeugbar),
  Schutz gegen Wiederverwendung eines Codes, Abschalten nur mit Passwort +
  Code, Rate-Limit. Ohne eigene Abhängigkeit (RFC 6238 mit `node:crypto`),
  Unit-Tests mit den RFC-Testvektoren und E2E-Ablauf.

- CSP-Verstöße werden gesammelt: Browser melden sie per `report-uri` an
  `/api/csp-report` (eigene Route, kein externer Dienst, Rate-Limit, nur
  Seiten-/Dateipfade ohne Query und ohne IP), das Admin-Dashboard zeigt sie
  gruppiert mit Zähler an und kann sie löschen. E2E-Test mit echtem
  Verstoß im Browser.
- `next dev` ohne Konsolenfehler: `X-Content-Type-Options: nosniff` nur noch
  in Produktion.

- Content-Security-Policy auf allen Seiten: Skripte nur von der eigenen
  Domain plus Hash für das Theme-Skript (kein `unsafe-inline`/`eval` in
  Produktion), kein Einbetten in fremde Seiten (`frame-ancestors 'none'`);
  E2E-Test prüft Hash und CSP-Verstöße.
- Admin-Passwort im Dashboard ändern, ohne Redeploy (Hash in Redis, schlägt
  `ADMIN_PASSWORD_HASH`; alle anderen Sitzungen enden; Rate-Limit; Wiederherstellung
  durch Löschen des Redis-Keys `auth:password`).
- Admin-Sitzungen laufen nach 24 h ohne Aktivität ab (gleitende Verlängerung
  bei Nutzung, spätestens 7 Tage nach dem Login); das Dashboard zeigt
  Anmeldezeit, Ablauf, die letzten 5 Logins und den letzten Logout.

- Admin-Sitzungen widerrufbar: Logout erhöht eine Sitzungs-Version in Redis
  und beendet damit alle Sitzungen (auch auf anderen Geräten); bei
  unerreichbarem Redis schlägt die Prüfung sicher fehl.
- Aktiver Navigationspunkt springt nicht mehr beim Klick (Observer pausiert
  bis `scrollend`, Mittellinien-`rootMargin` statt 50-%-Schwelle).
- `<html lang>` folgt der gewählten Sprache (Default `de`).
- `/projects`: Datum in der gewählten Sprache, robuste `MM-YYYY`-Sortierung,
  Technologien kommagetrennt.
- Admin-API trimmt Namen/Tags beim Speichern; strengere Payload-Prüfung.
- Karten nutzen `--color-*`-Variablen statt `text-gray-400`/`border-blue-600`.
- Vitest-Setup mit ersten Unit-Tests.
- Vitest-Tests für `/api/admin/*` und `/api/contact` (gemocktes Redis/`fetch`).
- `/projects`: Jahr-Spalte per Tastatur sortierbar (`<button>` + `aria-sort`),
  Links in Akzentfarbe; Sprachumschalter ist überall ein echter Button.
- CI-Vorlage `docs/ci/ci.yml`.
- Admin: Feldvalidierung (Pflichtfelder, `Year` = `MM-YYYY`, Links/Pfade) direkt
  am Feld, dieselben Regeln serverseitig (`src/lib/contentRules.ts`).
- Playwright-Tests (`npm run e2e`) inkl. Admin-Ablauf gegen einen
  In-Memory-Upstash-Ersatz, auch in der CI-Vorlage.
- Admin: „Ungespeichert“-Anzeige, Rückfrage vor dem Verlassen, verständliche
  Fehlermeldungen (auch bei abgelaufener Sitzung), „View on site“-Link nach
  dem Speichern.
- Admin: Einträge per ↑/↓ sortieren, Löschen mit „Undo“, einklappbare Karten
  mit Kurzfassung.
- Admin-Dashboard: Speicher-Status (Redis/Seed) und JSON-Backup
  (Download + geprüftes Wiederherstellen).
- Sektions-Navigation der Startseite ist per Tastatur bedienbar (echte Links,
  `aria-current`), Social-Icons haben Namen für Screenreader.
- Kontaktformular im Browser getestet (Versand, Honeypot, Rate-Limit,
  Anbieter-Fehler, Sprache) gegen einen Resend-Ersatz (`e2e/fake-resend.mjs`).
- Visuelle Regressionstests: Ganzseiten-Screenshot der Startseite hell/dunkel ×
  DE/EN (`e2e/visual.spec.ts`, neu aufnehmen mit `npm run e2e:update-snapshots`).
- Visuelle Tests zusätzlich für Mobil-Breite (390 px), `/projects` und die
  Rechtsseiten; `networkidle` in den E2E-Tests durch `waitForHydration`
  ersetzt (gelegentlicher Timeout im ersten Lauf nach frischem Build).
- Admin-Login gegen Durchprobieren geschützt (10 Versuche / 15 min pro IP,
  gemeinsamer Rate-Limiter `src/lib/rateLimit.ts` mit dem Kontaktformular),
  Hinweis im Login-Formular, Unit- und E2E-Test.
