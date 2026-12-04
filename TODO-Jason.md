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
- [ ] **Vercel-Deploy schlägt fehl** – auch auf `main` (seit `16d02d2`, inkl.
      deinem Merge `20389a4`); letzter erfolgreicher Deploy war `bdca645`.
      Lokal laufen `npm ci` + `npm run build` sauber durch (Node 24). Claude hat
      keinen Vercel-Zugang: bitte `npx vercel inspect <deployment> --logs`
      ansehen (Link im PR-Check). Mögliche Ursachen: Env-Variablen
      (`REDIS_REST_*`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`), Node-Version
      im Projekt, Account-/Team-Limits.
