import { useState } from 'react';
import AdminLayout from '@/src/components/Admin/AdminLayout';
import Field from '@/src/components/Admin/Field';
import SaveBar from '@/src/components/Admin/SaveBar';
import EntryCard, { CollapseControls, iconButton, useCollapsed } from '@/src/components/Admin/EntryCard';
import TransferDialog from '@/src/components/Admin/TransferDialog';
import { useAdminCollection } from '@/src/components/Admin/useAdminCollection';
import { validateEducation, validateJob } from '@/src/lib/contentRules';
import { droppedFromEducation, educationToJob } from '@/src/lib/transfer';
import { normalizeEducation } from '@/src/lib/validation';
import { Education } from '@/src/types/Types';

const blankEducation = (): Education => ({
  Institution: '',
  Degree: { de: '', en: '' },
  Period: '',
  Location: '',
  Description: { de: '', en: '' },
  Link: '',
  Certificate: '',
});

type Bilingual = 'Degree' | 'Description';

export default function AdminEducation() {
  const {
    items: entries,
    ids,
    loadState,
    dirty,
    saving,
    message,
    savedOk,
    update,
    add,
    remove,
    move,
    undoRemove,
    lastRemoved,
    save,
    removeAndSave,
    errorFor,
    visibleErrorCount,
    touch,
  } = useAdminCollection<Education>({
    endpoint: '/api/admin/education',
    validate: validateEducation,
    normalize: normalizeEducation,
  });
  const cards = useCollapsed();
  // Stable id of the entry being moved to Experience (dialog open).
  const [moving, setMoving] = useState<number | null>(null);
  const movingIndex = moving === null ? -1 : ids.indexOf(moving);

  if (loadState !== 'ready') {
    return (
      <AdminLayout title="Education">
        {loadState === 'loading' ? (
          <p>Loading...</p>
        ) : (
          <p role="alert">Could not load education. Reload the page or log in again.</p>
        )}
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Education" dirty={dirty}>
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">Education</h1>
          <CollapseControls onCollapseAll={() => cards.collapseAll(ids)} onExpandAll={cards.expandAll} />
        </div>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Degrees, apprenticeships and courses, newest first. Shown on the homepage and the CV; with no entries the
          section is hidden.
        </p>

        {entries.length === 0 && (
          <p className="rounded border border-dashed border-[var(--color-border)] p-4 text-sm text-[var(--color-text-secondary)]">
            No entries yet. Use &quot;Add&quot; below to create the first one.
          </p>
        )}

        <div className="flex flex-col gap-6">
          {entries.map((entry, index) => {
            const bilingual = (
              field: Bilingual,
              lang: 'de' | 'en',
              label: string,
              multiline = false,
              required = true
            ) => (
              <Field
                id={`education-${index}-${field}-${lang}`}
                label={label}
                multiline={multiline}
                required={required}
                value={entry[field][lang]}
                onChange={(value) => update(index, { [field]: { ...entry[field], [lang]: value } })}
                onBlur={() => touch(index, `${field}.${lang}`)}
                error={errorFor(index, `${field}.${lang}`)}
              />
            );
            return (
              <EntryCard
                key={ids[index]}
                bodyId={`education-${ids[index]}-fields`}
                index={index}
                total={entries.length}
                title={entry.Degree.en || entry.Degree.de}
                subtitle={[entry.Institution, entry.Period].filter(Boolean).join(' · ')}
                errorCount={visibleErrorCount(index)}
                open={cards.isOpen(ids[index])}
                onToggle={() => cards.toggle(ids[index])}
                onMove={(delta) => move(index, delta)}
                onDelete={() => remove(index)}
                actions={
                  <button
                    type="button"
                    onClick={() => setMoving(ids[index])}
                    disabled={dirty}
                    title={dirty ? 'Save or undo your changes first' : undefined}
                    aria-label={`Move ${(entry.Degree.en || entry.Institution).trim() || '(untitled)'} to Experience`}
                    className={iconButton}
                  >
                    → Experience
                  </button>
                }
              >
                {bilingual('Degree', 'de', 'Degree / title (DE)')}
                {bilingual('Degree', 'en', 'Degree / title (EN)')}
                <Field
                  id={`education-${index}-Institution`}
                  label="Institution"
                  required
                  value={entry.Institution}
                  onChange={(Institution) => update(index, { Institution })}
                  onBlur={() => touch(index, 'Institution')}
                  error={errorFor(index, 'Institution')}
                />
                <Field
                  id={`education-${index}-Period`}
                  label={<>Period (e.g. &quot;2018 - 2021&quot;)</>}
                  required
                  value={entry.Period}
                  onChange={(Period) => update(index, { Period })}
                  onBlur={() => touch(index, 'Period')}
                  error={errorFor(index, 'Period')}
                />
                <Field
                  id={`education-${index}-Location`}
                  label="Location (optional)"
                  value={entry.Location}
                  onChange={(Location) => update(index, { Location })}
                />
                {bilingual('Description', 'de', 'Description (DE, optional)', true, false)}
                {bilingual('Description', 'en', 'Description (EN, optional)', true, false)}
                <Field
                  id={`education-${index}-Link`}
                  label="Website (optional)"
                  placeholder="https://..."
                  value={entry.Link}
                  onChange={(Link) => update(index, { Link })}
                  onBlur={() => touch(index, 'Link')}
                  error={errorFor(index, 'Link')}
                />
                <Field
                  id={`education-${index}-Certificate`}
                  label="Certificate PDF path (optional)"
                  placeholder="/documents/example.pdf"
                  value={entry.Certificate}
                  onChange={(Certificate) => update(index, { Certificate })}
                  onBlur={() => touch(index, 'Certificate')}
                  error={errorFor(index, 'Certificate')}
                />
              </EntryCard>
            );
          })}
        </div>

        <SaveBar
          onAdd={() => add(blankEducation())}
          onSave={save}
          saving={saving}
          dirty={dirty}
          message={message}
          savedOk={savedOk}
          removedLabel={lastRemoved ? lastRemoved.Degree.en || lastRemoved.Institution : null}
          onUndo={undoRemove}
          viewHref="/#education"
        />
        {dirty && entries.length > 0 && (
          <p className="text-xs text-[var(--color-text-secondary)]">
            &quot;→ Experience&quot; is available once all changes are saved.
          </p>
        )}
        {movingIndex >= 0 && (
          <TransferDialog
            initial={educationToJob(entries[movingIndex])}
            name={entries[movingIndex].Degree.en || entries[movingIndex].Institution}
            targetLabel="Experience"
            targetEndpoint="/api/admin/experience"
            targetHref="/admin/experience"
            validate={validateJob}
            labels={{
              Company: 'Company',
              Belonging: 'Period',
              'Description.de': 'Description (DE)',
              'Description.en': 'Description (EN)',
              EmployeeReferences: 'Reference PDF path',
            }}
            dropped={droppedFromEducation(entries[movingIndex])}
            onCopied={() =>
              removeAndSave(
                movingIndex,
                `Moved ${entries[movingIndex].Institution.trim()} to Experience.`
              )
            }
            onClose={() => setMoving(null)}
          />
        )}
      </div>
    </AdminLayout>
  );
}
