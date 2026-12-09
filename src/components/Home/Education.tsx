import { Education, Language } from '@/src/types/Types';

/**
 * Homepage education list, laid out like the experience cards (period in
 * the left column on wide screens) but not clickable: everything fits on the
 * card, links open the institution's site or the certificate PDF.
 */
export default function EducationList(props: { entries: Education[]; lang: Language }) {
  const label = labelStore[props.lang];
  return (
    <div className="flex flex-col gap-y-4 pb-10">
      {props.entries.map((entry, index) => {
        const description = entry.Description[props.lang];
        const where = [entry.Institution, entry.Location].filter(Boolean).join(', ');
        return (
          <article
            key={`${entry.Institution}-${index}`}
            className="w-full md:grid md:grid-cols-[25%_75%] p-2 rounded border border-transparent hover:bg-[var(--color-hover)] backdrop-blur duration-300"
          >
            <div className="hidden md:block text-sm text-[var(--color-text-secondary)]">{entry.Period}</div>
            <div className="px-2 flex flex-col gap-1">
              <h3 className="font-bold text-lg">{entry.Degree[props.lang]}</h3>
              <p className="text-[var(--color-text-secondary)]">
                {where}
                <span className="md:hidden"> · {entry.Period}</span>
              </p>
              {description && <p>{description}</p>}
              {(entry.Link || entry.Certificate) && (
                <div className="flex flex-wrap gap-4 pt-2 text-sm">
                  {entry.Link && (
                    <a
                      href={entry.Link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--color-accent)] hover:underline"
                    >
                      {label.website} ↗
                    </a>
                  )}
                  {entry.Certificate && (
                    <a
                      href={entry.Certificate}
                      target="_blank"
                      rel="noopener"
                      className="text-[var(--color-accent)] hover:underline"
                    >
                      {label.certificate} ↗
                    </a>
                  )}
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

const labelStore = {
  de: { website: 'Website', certificate: 'Zeugnis (PDF)' },
  en: { website: 'Website', certificate: 'Certificate (PDF)' },
};
