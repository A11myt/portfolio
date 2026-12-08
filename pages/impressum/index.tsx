import Seo from "@/src/components/Seo";
import LegalPageLayout from "@/src/components/Legal/LegalPageLayout";
import Placeholder from "@/src/components/Legal/Placeholder";
import { GetStaticProps } from "next";
import { useLanguage } from "@/src/context/LanguageContext";
import { getOwnerName } from "@/src/lib/content";

type LegalProps = { ownerName: string };

// TODO(Jason): Replace every <Placeholder> with the final legal text, then
// drop `noindex` below (see TODO-Jason.md).
export default function Impressum({ ownerName }: LegalProps) {
  const { language } = useLanguage();

  return (
    <>
      <Seo
        title={language === "de" ? `Impressum – ${ownerName}` : `Legal Notice – ${ownerName}`}
        description="Impressum / Legal Notice"
        path="/impressum"
        noindex
      />
      <LegalPageLayout title={language === "de" ? "Impressum" : "Legal Notice"} ownerName={ownerName}>
        {language === "de" ? <De /> : <En />}
      </LegalPageLayout>
    </>
  );
}

function De() {
  return (
    <>
      <h2>Angaben zum Anbieter</h2>
      <p>
        <Placeholder>Name</Placeholder>
        <br />
        <Placeholder>Straße und Hausnummer</Placeholder>
        <br />
        <Placeholder>PLZ und Ort</Placeholder>
      </p>

      <h2>Kontakt</h2>
      <p>
        E-Mail: <Placeholder>E-Mail-Adresse</Placeholder>
        <br />
        <Placeholder>ggf. weitere Kontaktmöglichkeit</Placeholder>
      </p>

      <h2>Weitere Angaben</h2>
      <p>
        <Placeholder>
          Weitere Pflichtangaben, Verantwortlicher für Inhalte, Haftungshinweise
          – Rechtstext von Jason
        </Placeholder>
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

      <h2>Provider</h2>
      <p>
        <Placeholder>Name</Placeholder>
        <br />
        <Placeholder>Street and number</Placeholder>
        <br />
        <Placeholder>Postcode and city</Placeholder>
      </p>

      <h2>Contact</h2>
      <p>
        Email: <Placeholder>Email address</Placeholder>
        <br />
        <Placeholder>additional contact option, if any</Placeholder>
      </p>

      <h2>Further information</h2>
      <p>
        <Placeholder>
          Further mandatory information, person responsible for content,
          liability notes – legal text from Jason
        </Placeholder>
      </p>
    </>
  );
}

export const getStaticProps: GetStaticProps<LegalProps> = async () => ({
  props: { ownerName: await getOwnerName() },
  // Profile saves revalidate on demand; this is only the safety net.
  revalidate: 3600,
});
