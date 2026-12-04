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
