# TODO für Jason

Punkte, die Claude nicht selbst entscheiden oder erledigen soll.

- [ ] **Impressum / Datenschutzerklärung: Rechtstexte einsetzen.** Die Seiten
      `/impressum` und `/privacy` sind technisch eingebaut (DE/EN, Footer-Links
      auf Startseite, `/projects`, `/manifest`), enthalten aber nur orange
      markierte Platzhalter (`<Placeholder>` in `pages/impressum/index.tsx` und
      `pages/privacy/index.tsx`). Offen, bitte selbst entscheiden/erledigen:
      - Rechtstexte (Anschrift, Kontakt, Datenschutzerklärung inkl. Vercel
        Hosting/Analytics/Speed Insights) formulieren bzw. prüfen lassen.
        Die Abschnitts-Überschriften sind nur eine technische Bestandsaufnahme,
        keine Rechtsberatung.
      - Ob die englische Fassung bleiben soll (oder nur Hinweis „Deutsche
        Fassung maßgeblich“).
      - Ob die Seiten indexiert werden sollen: aktuell `noindex` und nicht in
        der Sitemap, solange Platzhalter drin sind. `robots.txt` sperrt
        `/privacy` nicht mehr (sonst sehen Crawler das `noindex` nicht).
      - Ggf. Cookie-/Consent-Frage zu Vercel Analytics klären.
      Text einfach schicken – Claude baut ihn ein.
- [ ] **Projektnamen in Redis bereinigen:** `" AstronvimV4"` und `" Darknord"`
      haben ein führendes Leerzeichen. Seit diesem PR trimmt die Admin-API
      beim Speichern – einmal im Admin-Panel auf „Save All“ klicken genügt.
- [ ] **Text des Projekts „Portfolio“** erwähnt nur das Dark-Theme – ggf. anpassen.
- [ ] **CI-Workflow freischalten:** `.github/workflows/` kann Claude ohne Token
      mit `workflow`-Scope nicht pushen. Die fertige Datei liegt in
      `docs/ci/ci.yml` – einmal `mkdir -p .github/workflows && git mv
      docs/ci/ci.yml .github/workflows/ci.yml`, committen, pushen. Danach ggf.
      in den Branch-Protection-Regeln von `main` den Check „CI / verify“
      als Pflicht setzen.
- [ ] **Tag-Farbe prüfen:** Die Technologie-Chips auf Karten (und jetzt auch im
      Erfahrungs-Modal) haben jetzt einen Rand in der Akzentfarbe (Orange)
      statt Blau, die Links in der `/projects`-Tabelle ebenfalls Orange, damit Hell/Dunkel konsistent
      sind. Wenn Blau gewollt war, sag Bescheid – dann bekommt es eine eigene
      `--color-*`-Variable.
- [ ] **Vercel: Node-Version prüfen.** Deploys schlugen seit `16d02d2` sofort
      fehl (Build startete gar nicht) – vermutlich veraltete Node-Version im
      Vercel-Projekt. `package.json` pinnt jetzt `"engines": { "node": "24.x" }`
      (hat bei Vercel Vorrang). Zusätzlich unter *Settings → Build & Deployment →
      Node.js Version* auf 24.x stellen. Wenn der Deploy danach weiter sofort
      scheitert: `npx vercel inspect <deployment> --logs` an Claude geben.
- [ ] **Kontaktbereich einrichten** (Code ist fertig, aber per Env-Vars
      abgeschaltet, solange nichts gesetzt ist – siehe `.env.example`):
  - **Öffentliche E-Mail-Adresse** festlegen, die als `mailto:`-Link
    angezeigt wird → `CONTACT_PUBLIC_EMAIL` in Vercel setzen. Achtung: Die
    Adresse steht dann im HTML und wird von Spam-Crawlern gefunden – ggf.
    eine eigene Alias-Adresse nehmen.
  - **Zieladresse** für Formular-Nachrichten festlegen → `CONTACT_TO_EMAIL`
    (darf privat sein, wird nie ausgeliefert).
  - **Formular-Versand (optional):** Account bei [Resend](https://resend.com)
    anlegen (Free-Tier reicht), Absender-Domain verifizieren (DNS-Einträge),
    dann `RESEND_API_KEY` und `CONTACT_FROM_EMAIL` (z. B.
    `Portfolio <kontakt@deine-domain.de>`) setzen. Ohne diese drei Werte zeigt
    die Seite nur den `mailto:`-Link. Anderer Anbieter gewünscht? Sag
    Bescheid, dann passe ich `sendContactMail` in `src/lib/contact.ts` an.
  - **Rate-Limit** (5 Nachrichten/Stunde pro Client) nutzt das vorhandene
    Redis (`REDIS_REST_URL`/`TOKEN`); gespeichert wird nur ein Hash der IP
    für 1 h.
  - **Datenschutz:** Das Formular verarbeitet Name, E-Mail und Nachricht und
    gibt sie an Resend (USA) weiter. In `/privacy` gibt es dafür jetzt einen
    Platzhalter-Abschnitt „Kontaktformular“ (siehe Punkt oben) – ggf.
    Hinweis/Checkbox am Formular ergänzen.
  - Nach dem Setzen der Env-Vars **neu deployen** (die Startseite ist statisch,
    die Konfiguration wird beim Build gelesen; spätestens nach 1 h greift
    auch die Revalidierung).
- [ ] **Admin-Passwort jetzt im Dashboard änderbar** (Abschnitt „Password“,
      braucht Redis). Danach gilt das in Redis gespeicherte Passwort, nicht
      mehr `ADMIN_PASSWORD_HASH`. Bitte merken: **Passwort vergessen?** Im
      Upstash-Konsolen-Data-Browser den Key `auth:password` löschen – dann
      gilt wieder das Passwort aus der Vercel-Env-Var. Empfehlung: einmal
      ein neues, langes Passwort setzen (Passwortmanager) und die alte
      Env-Var trotzdem als Notfall-Zugang behalten.
- [ ] **Nach dem nächsten Deploy kurz prüfen (CSP):** Die Seite sendet jetzt
      eine Content-Security-Policy. Lokal ist alles getestet, auf Vercel noch
      nicht. Bitte einmal die Live-Seite öffnen, in den DevTools (Konsole)
      nach roten „Content Security Policy“-Meldungen schauen und prüfen, ob
      im Vercel-Dashboard weiter Analytics-/Speed-Insights-Daten ankommen.
      Falls nicht: Meldung an Claude geben, die Policy steht in
      `src/lib/csp.ts`. Neu: Verstöße landen jetzt auch im Admin-Dashboard
      unter „Security policy reports“ (braucht Redis, sonst nur in den
      Vercel-Function-Logs als `csp-violation …`). Einzelne Einträge mit
      `chrome-extension:` o. Ä. sind meist Browser-Erweiterungen von
      Besuchern und harmlos.
- [ ] **Datenschutz: CSP-Berichte erwähnen?** Browser schicken bei
      CSP-Verstößen automatisch einen Bericht an `/api/csp-report`.
      Gespeichert werden nur Seiten-URL (ohne Query), blockierte
      Adresse und Skriptdatei; die IP wird nur gehasht für das Rate-Limit
      (10 min) verwendet. Ob das in die Datenschutzerklärung gehört,
      bitte beim Formulieren der Rechtstexte mit entscheiden.
- [ ] **Zwei-Faktor-Anmeldung einschalten (optional, empfohlen):** Im
      Admin-Dashboard unter „Two-factor login“ → „Set up two-factor login“.
      Am Desktop den **QR-Code** mit der App scannen, am Handy den Link
      „open in authenticator app“ antippen (oder den Schlüssel von Hand in
      Aegis/2FAS/Google Authenticator eintragen), den
      angezeigten Code eingeben. Danach erscheinen **10 Ersatzcodes – nur
      einmal**: in den Passwortmanager legen. Einschalten meldet alle anderen
      Sitzungen ab. **Handy und Ersatzcodes verloren?** Im
      Upstash-Konsolen-Data-Browser den Key `auth:totp` löschen – dann reicht
      wieder das Passwort. Braucht Redis. Live auf Vercel noch nicht
      getestet (lokal mit echtem RFC-Algorithmus und Browser-Test). Der
      QR-Code ist mit einem unabhängigen QR-Leser (jsQR) geprüft, aber noch
      nicht mit einer echten Handy-Kamera – beim ersten Einrichten bitte
      kurz Bescheid geben, ob Scannen klappt.
