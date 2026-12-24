import { useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import type { SchemaChangeImpact } from '../../api/schemaArtifactApi';

type Props = {
  impact: SchemaChangeImpact;
  busy: boolean;
  onCancel: () => void;
  /** The database destinations whose columns the person agreed to rename. */
  onConfirm: (renameColumns: string[]) => void;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Shown before a schema save that changes anything extraction uses: fields, aliases, confidence thresholds, required flags or rules. Lists
 * the field changes (fields keep a permanent id, so a rename is told from a removal plus a new field without asking), the business rules
 * that follow them, each destination whose field mapping follows, and the documents under review that are
 * processed again. A database column is renamed with its field only when the person ticks it (off by default).
 */
export function SchemaChangeDialog({ impact, busy, onCancel, onConfirm }: Props) {
  const { changes, destinations, documents } = impact;
  const [renameColumns, setRenameColumns] = useState<string[]>([]);
  return (
    <section role="alertdialog" aria-modal="true" aria-label="Schema change dialog" className="schema-editor__confirm" style={{ width: 'min(640px, 94vw)', maxHeight: '86vh', overflow: 'auto' }}>
      <h2 style={{ margin: 0 }}>Apply these schema changes?</h2>
      <p style={{ margin: 0 }}>Saving updates the {impact.schemaName} schema everywhere it is used. Extraction and review use these settings, so documents under review are processed again.</p>

      <div>
        <h3 style={{ fontSize: 14, margin: '4px 0' }}>Schema Changes</h3>
        <ul aria-label="Schema Changes" style={{ margin: 0, paddingLeft: 18 }}>
          {changes.map((c) => (
            <li key={`${c.kind}:${c.path}`}>{c.text}</li>
          ))}
        </ul>
      </div>

      {impact.rules && impact.rules.length > 0 ? (
        <div>
          <h3 style={{ fontSize: 14, margin: '4px 0' }}>Business Rules</h3>
          <ul aria-label="Business rule changes" style={{ margin: 0, paddingLeft: 18 }}>{impact.rules.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      ) : null}

      <div>
        <h3 style={{ fontSize: 14, margin: '4px 0' }}>Destinations</h3>
        {destinations.length === 0 ? <p style={{ margin: 0 }} className="muted">No destination field mapping needs to change.</p> : (
          <ul aria-label="Destinations affected" style={{ margin: 0, paddingLeft: 18 }}>
            {destinations.map((d) => (
              <li key={d.id}>
                <b>{d.name}</b> <span className="muted">({d.type === 'RESTWebhook' ? 'REST API' : d.type === 'SqlDatabase' ? 'Database' : d.type}{d.enabled ? '' : ', disabled'})</span>
                <ul style={{ margin: 0, paddingLeft: 18 }}>{d.notes.map((n) => <li key={n}>{n}</li>)}</ul>
                {d.columnRenames && d.columnRenames.length > 0 ? (
                  <label style={{ display: 'flex', gap: 6, alignItems: 'flex-start', margin: '4px 0' }}>
                    <input type="checkbox" disabled={busy} checked={renameColumns.includes(d.id)} aria-label={`Also rename the ${d.columnRenames.length === 1 ? 'column' : 'columns'} in the database of ${d.name}`}
                      onChange={(e) => setRenameColumns((ids) => (e.target.checked ? [...ids, d.id] : ids.filter((id) => id !== d.id)))} />
                    <span>
                      Also rename the {d.columnRenames.length === 1 ? 'column' : 'columns'} in the database: {d.columnRenames.map((r) => `${r.from} to ${r.to} in table ${r.table}`).join('; ')}.
                      <span className="muted"> Data already stored is kept. Reports that read the old name must be changed.</span>
                    </span>
                  </label>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 style={{ fontSize: 14, margin: '4px 0' }}>Documents</h3>
        {documents.underReview === 0 ? <p style={{ margin: 0 }} className="muted">No {impact.schemaName} document is waiting for review. Approved documents are not changed.</p> : (
          <>
            <p style={{ margin: 0 }}>
              <b>{plural(documents.underReview, 'document')}</b> under review will be processed again against the new schema and get a fresh review. Approved documents are not changed.
            </p>
            {documents.withSavedEdits > 0 || documents.openNow > 0 ? (
              <p role="alert" style={{ margin: '4px 0 0' }}>
                {documents.withSavedEdits > 0 ? `${plural(documents.withSavedEdits, 'review has', 'reviews have')} saved edits that will be replaced. ` : ''}
                {documents.openNow > 0 ? `${plural(documents.openNow, 'review is', 'reviews are')} open by a reviewer right now.` : ''}
              </p>
            ) : null}
          </>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <ButtonComponent type="button" cssClass="secondary-button" disabled={busy} onClick={onCancel}>Cancel</ButtonComponent>
        <ButtonComponent type="button" cssClass="primary-button" disabled={busy} aria-busy={busy} onClick={() => onConfirm(renameColumns)}>{busy ? 'Saving…' : 'Save and apply'}</ButtonComponent>
      </div>
    </section>
  );
}
