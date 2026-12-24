import { createContext, useContext } from 'react';
import { StatusBadge } from '@/features/document-status';
import { DocumentRowAction } from '@/features/documents/reprocess/DocumentRowAction';
import { canDeleteStatus } from '@/features/documents/delete/DeleteDocumentsDialog';
import { DocumentExportStatus } from '@/features/review-workspace/fieldReview/DocumentExportStatus';
import { retryStatus } from '@/features/review-workspace/fieldReview/documentExport';
import { showsExportStatus } from '@/features/review-workspace/fieldReview/exportsFlag';
import { reprocessingTitle } from '@/features/schema-management/workspace/components/ReprocessingStatus';
import { CheckBoxComponent } from '@/modules/document-repository/components/syncfusion';
import { approvalOf, type RepositoryInboxDocument } from '@/modules/document-repository/types';
import { DocumentNameCell } from '@/shared/components/DocumentNameCell';
import { ConfidenceText, MetadataText } from '@/shared/metadata';
import { failedStatusTitle } from '../failedStatusTitle';
import { DocumentMoreMenu } from './DocumentMoreMenu';
import { sourceLabel } from './documentSources';

/**
 * The cells of the Documents grid. A cell template must stay the same function for the life of the page: when it changes, the grid
 * clears every cell and refills them later, and rows redrawn in between stay blank (work item 0001). So every template is defined
 * here once, and what it needs from the page comes from this context, not from a function made inside the page.
 */
export type DocumentGridActions = {
  canClassify: boolean;
  canRetryExports: boolean;
  selectedIds: ReadonlySet<string>;
  allSelected: boolean;
  selectAll: (checked: boolean) => void;
  toggleSelected: (documentId: string, checked: boolean) => void;
  openExport?: (exportId: string) => void;
  reprocess: (documentId: string) => void;
  notice: (text: string) => void;
  exportRetried: () => void;
  remove?: (documentId: string, fileName: string) => void;
};
export const DocumentGridContext = createContext<DocumentGridActions | null>(null);
function useGridActions(): DocumentGridActions {
  const actions = useContext(DocumentGridContext);
  if (!actions) throw new Error('Document grid cells need a DocumentGridContext.');
  return actions;
}

type Row = RepositoryInboxDocument & { reprocessing?: boolean; reprocessingReason?: string | null };

const dateFormatter = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
function parseDate(value?: string) {
  const parsed = value ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
}
function formatDate(value?: string) {
  const parsed = parseDate(value);
  return parsed ? dateFormatter.format(parsed) : '—';
}
function DateCell({ value }: { value?: string }) {
  const parsed = parseDate(value);
  return <span title={parsed ? dateTimeFormatter.format(parsed) : undefined}>{formatDate(value)}</span>;
}

// The grid cell clips and the next column paints over anything inside it, so the failure tooltip is fixed to the screen, beside the badge.
function placeFailureTooltip(event: React.SyntheticEvent<HTMLElement>) {
  const host = event.currentTarget;
  const tip = host.querySelector<HTMLElement>('.repository-failure-tooltip');
  if (!tip) return;
  const box = host.getBoundingClientRect();
  tip.style.top = `${box.top + box.height / 2}px`;
  tip.style.left = `${box.right + 10}px`;
}

/** The CheckBox moves its own <input> into a wrapper it creates. A span React owns lets the header cell be torn down on navigation without a removeChild NotFoundError (AB#572584), as the row checkboxes already do. */
export function SelectAllHeader() {
  const { allSelected, selectAll } = useGridActions();
  return (
    <span>
      <CheckBoxComponent aria-label="Select all documents on this page" checked={allSelected} change={(e: { checked?: boolean }) => selectAll(!!e.checked)} />
    </span>
  );
}

export function SelectCell(row: Row) {
  const { selectedIds, toggleSelected } = useGridActions();
  if (!row.documentId) return null;
  return (
    <span onClick={(e) => e.stopPropagation()} title={canDeleteStatus(row.repositoryStatus) ? undefined : 'Can be deleted after processing'}>
      <CheckBoxComponent aria-label={`Select ${row.displayFileName ?? row.documentId}`} checked={selectedIds.has(row.documentId)} disabled={!canDeleteStatus(row.repositoryStatus)}
        change={(e: { checked?: boolean }) => toggleSelected(row.documentId!, !!e.checked)} />
    </span>
  );
}

export const NameCell = (row: Row) => <DocumentNameCell name={row.displayFileName} fallback={row.documentId} />;
export const TypeCell = (row: Row) => <MetadataText value={row.documentType} missingLabel="Document type not available" />;
export const SchemaCell = (row: Row) => <MetadataText value={row.schemaName} missingLabel="Schema not available" />;
export const SourceCell = (row: Row) => <span className="repository-source" title={row.source || undefined}>{sourceLabel(row.source)}</span>;
export const ConfidenceCell = (row: Row) => <ConfidenceText value={row.confidence} />;
export const CreatedCell = (row: Row) => <DateCell value={row.receivedAt} />;
export const UpdatedCell = (row: Row) => <DateCell value={row.updatedAt} />;

export function StatusCell(row: Row) {
  return (
    row.reprocessing
      ? <span className="pill p-warn" title={reprocessingTitle(row.reprocessingReason)}>Reprocessing</span>
      : (
        <span className="repository-status-cell" title={failedStatusTitle(row)}>
          {row.repositoryStatus === 'Failed' && row.failureReason ? (
            <span className="repository-failed-hover" tabIndex={0} onMouseEnter={placeFailureTooltip} onFocus={placeFailureTooltip}>
              <StatusBadge state={row.repositoryStatus} />
              <span className="repository-failure-tooltip" role="tooltip">
                {row.failureDescription || row.failureReason}
              </span>
            </span>
          ) : (
            <StatusBadge state={row.repositoryStatus === 'Ready' ? 'ReviewRequired' : row.repositoryStatus} />
          )}
          {approvalOf(row) === 'auto' ? <span className="pill p-acc repository-approval" title="Approved automatically: every field met its confidence threshold">Auto-approved</span> : null}
          {approvalOf(row) === 'reviewed' ? <span className="pill repository-approval repository-approval--reviewed" title="Approved by a reviewer">Reviewed</span> : null}
        </span>
      )
  );
}

export function ExportCell(row: Row) {
  const { openExport } = useGridActions();
  return showsExportStatus(row.repositoryStatus) ? <DocumentExportStatus value={row.export} onOpen={openExport} /> : <span aria-label="No export">—</span>;
}

export function ActionsCell(row: Row) {
  const { canClassify, canRetryExports, reprocess, notice, exportRetried, remove } = useGridActions();
  if (!row.documentId) return null;
  return (
    <div className="repository-row-actions">
      {/* Reprocess needs Documents.Classify; Retry Export also needs Review.Manage, like the server. */}
      {canClassify ? (
        <DocumentRowAction documentId={row.documentId} status={row.repositoryStatus} exportStatus={showsExportStatus(row.repositoryStatus) ? retryStatus(row.export, canRetryExports) : null}
          reprocessing={row.reprocessing} canReprocess={row.canReprocess !== false} onReprocess={reprocess}
          onNotice={(text, retried) => { notice(text); if (retried) exportRetried(); }} />
      ) : null}
      {/* Downloads: everyone who can open a document, like the viewer's Download and Export Data buttons. */}
      <DocumentMoreMenu documentId={row.documentId} fileName={row.displayFileName ?? row.documentId} status={row.repositoryStatus} onNotice={notice} onDelete={remove} />
    </div>
  );
}
