import Seo from "@/src/components/Seo";
import LegalPageLayout from "@/src/components/Legal/LegalPageLayout";
import Placeholder from "@/src/components/Legal/Placeholder";
import { GetStaticProps } from "next";
import { useLanguage } from "@/src/context/LanguageContext";
import { getOwnerName } from "@/src/lib/content";

type LegalProps = { ownerName: string };

// TODO(Jason): Replace every <Placeholder> with the final legal text, then
// drop `noindex` below (see TODO-Jason.md). The headings only list what the
// site technically does today; they are not legal advice.
export default function Privacy({ ownerName }: LegalProps) {
  const { language } = useLanguage();

  return (
    <>
      <Seo
        title={language === "de" ? `Datenschutz – ${ownerName}` : `Privacy Policy – ${ownerName}`}
        description="Datenschutzerklärung / Privacy Policy"
        path="/privacy"
        noindex
      />
      <LegalPageLayout title={language === "de" ? "Datenschutzerklärung" : "Privacy Policy"} ownerName={ownerName}>
        {language === "de" ? <De /> : <En />}
      </LegalPageLayout>
    </>
  );
}

function De() {
  return (
    <>
      <h2>Verantwortlicher</h2>
      <p>
        <Placeholder>Name, Anschrift, E-Mail des Verantwortlichen</Placeholder>
      </p>

      <h2>Hosting</h2>
      <p>
        <Placeholder>Rechtstext zum Hosting bei Vercel (Server-Logs, IP-Adressen)</Placeholder>
      </p>

      <h2>Reichweitenmessung und Performance</h2>
      <h3>Vercel Web Analytics</h3>
      <p>
        <Placeholder>Rechtstext zu Vercel Web Analytics</Placeholder>
      </p>
      <h3>Vercel Speed Insights</h3>
      <p>
        <Placeholder>Rechtstext zu Vercel Speed Insights</Placeholder>
      </p>

      <h2>Lokale Speicherung im Browser</h2>
      <p>
        Die Seite speichert die gewählte Sprache und das Farbschema (hell/dunkel)
        im <code>localStorage</code> deines Browsers, damit die Auswahl beim
        nächsten Besuch erhalten bleibt. Diese Daten verlassen deinen Browser
        nicht.
      </p>
      <p>
        <Placeholder>ggf. rechtliche Einordnung durch Jason</Placeholder>
      </p>

      <h2>Kontaktformular</h2>
      <p>
        <Placeholder>
          Rechtstext zum Kontaktformular (Name, E-Mail, Nachricht; Versand über
          Resend; Rate-Limit mit gehashter IP für 1 Stunde)
        </Placeholder>
      </p>

      <h2>Externe Links</h2>
      <p>
        <Placeholder>Rechtstext zu Links auf GitHub, LinkedIn, Instagram</Placeholder>
      </p>

      <h2>Deine Rechte</h2>
      <p>
        <Placeholder>Betroffenenrechte, Beschwerderecht bei der Aufsichtsbehörde</Placeholder>
      </p>

      <p>
        Stand: <Placeholder>Datum</Placeholder>
      </p>
    </>
  );
}

function En() {
  return (
    <>
      <p>
        <Placeholder>
          Optional note that the German version is legally binding
        </Placeholder>
      </p>

      <h2>Controller</h2>
      <p>
        <Placeholder>Name, address, email of the controller</Placeholder>
      </p>

      <h2>Hosting</h2>
      <p>
        <Placeholder>Legal text on hosting with Vercel (server logs, IP addresses)</Placeholder>
      </p>

      <h2>Analytics and performance</h2>
      <h3>Vercel Web Analytics</h3>
      <p>
        <Placeholder>Legal text on Vercel Web Analytics</Placeholder>
      </p>
      <h3>Vercel Speed Insights</h3>
      <p>
        <Placeholder>Legal text on Vercel Speed Insights</Placeholder>
      </p>

      <h2>Local storage in your browser</h2>
      <p>
        This site stores your chosen language and colour scheme (light/dark) in
        your browser&apos;s <code>localStorage</code> so your choice is kept for
        your next visit. This data never leaves your browser.
      </p>
      <p>
        <Placeholder>legal classification by Jason, if needed</Placeholder>
      </p>

      <h2>Contact form</h2>
      <p>
        <Placeholder>
          Legal text on the contact form (name, email, message; delivery via
          Resend; rate limit using a hashed IP for 1 hour)
        </Placeholder>
      </p>

      <h2>External links</h2>
      <p>
        <Placeholder>Legal text on links to GitHub, LinkedIn, Instagram</Placeholder>
      </p>

      <h2>Your rights</h2>
      <p>
        <Placeholder>Data subject rights, right to lodge a complaint</Placeholder>
      </p>

      <p>
        Last updated: <Placeholder>date</Placeholder>
      </p>
    </>
  );
}

export const getStaticProps: GetStaticProps<LegalProps> = async () => ({
  props: { ownerName: await getOwnerName() },
  // Profile saves revalidate on demand; this is only the safety net.
  revalidate: 3600,
});
