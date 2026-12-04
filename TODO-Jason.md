# TODO für Jason

Punkte, die Claude nicht selbst entscheiden oder erledigen soll.

- [ ] **Impressum / Datenschutzerklärung prüfen.** Die Seite richtet sich an ein
      deutsches Publikum und nutzt Vercel Analytics/Speed Insights. Es gibt
      aktuell keine Impressums- oder Datenschutzseite (`robots.txt` sperrt
      `/privacy`, die Seite existiert aber nicht). Rechtliche Inhalte bitte selbst
      festlegen – Claude kann danach die Seiten technisch einbauen.
- [ ] **Projektnamen in Redis bereinigen:** `" AstronvimV4"` und `" Darknord"`
      haben ein führendes Leerzeichen. Seit diesem PR trimmt die Admin-API
      beim Speichern – einmal im Admin-Panel auf „Save All“ klicken genügt.
- [ ] **Text des Projekts „Portfolio“** erwähnt nur das Dark-Theme – ggf. anpassen.
- [ ] **CI-Workflow freischalten:** `.github/workflows/` kann Claude ohne Token
      mit `workflow`-Scope nicht pushen. Vorschlag: Job mit `npm ci`,
      `npm run lint`, `npm test`, `npx tsc --noEmit`, `npm run build`.
- [ ] **Tag-Farbe prüfen:** Die Technologie-Chips auf Karten haben jetzt einen
      Rand in der Akzentfarbe (Orange) statt Blau, damit Hell/Dunkel konsistent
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
    gibt sie an Resend (USA) weiter. Gehört in die Datenschutzerklärung
    (siehe Punkt oben) – ggf. Hinweis/Checkbox am Formular ergänzen.
  - Nach dem Setzen der Env-Vars **neu deployen** (die Startseite ist statisch,
    die Konfiguration wird beim Build gelesen; spätestens nach 1 h greift
    auch die Revalidierung).
