import { exportCounts, hiddenFailures, shownExport, type DocumentExport } from './documentExport';

const failures = (count: number) => (
  <span className="export-status-badge export-status-badge--danger document-export__failed"><span aria-hidden="true">🔴</span> {count} failed</span>
);

/** Export status of a document: the status, any failure it would hide, and the counts. With `onOpen` it opens the export. */
export function DocumentExportStatus({ value, onOpen }: { value?: DocumentExport | null; onOpen?: (exportId: string) => void }) {
  const { icon, label, tone } = shownExport(value);
  const failed = hiddenFailures(value);
  const counts = exportCounts(value, false);
  const full = [label, exportCounts(value) || (failed > 0 ? `${failed} failed` : '')].filter(Boolean).join(': ');
  const content = (
    <span className="document-export" title={full}>
      <span className={`export-status-badge export-status-badge--${tone}`}><span aria-hidden="true">{icon}</span> {label}</span>
      {failed > 0 ? failures(failed) : null}
      {counts ? <span className="document-export__counts">{counts}</span> : null}
    </span>
  );
  const exportId = value?.exportId;
  if (!onOpen || !exportId) return <span role="status" aria-label={`Export status: ${full}`}>{content}</span>;
  return (
    <button type="button" className="export-badge-button" aria-label={`Export status: ${full}. View export details`} onClick={() => onOpen(exportId)}>{content}</button>
  );
}
