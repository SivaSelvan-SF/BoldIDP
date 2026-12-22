import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useState } from 'react';
import { retryFailedExportsForDocument } from '@/features/review-workspace/fieldReview/exportsApi';
import { canReprocess } from './ReprocessDialog';

export type RowAction = 'reprocess' | 'retryExport' | null;

/**
 * The one action a document row offers: Retry Export when its export failed, Reprocess when it is in review or its processing
 * failed, and nothing for documents being processed or finished (approved, completed, exported, rejected).
 */
export function rowActionFor(status: string | null | undefined, exportStatus: string | null | undefined, reprocessing = false, reprocessAllowed = true): RowAction {
  if (reprocessing) return null;
  if (exportStatus === 'ExportFailed') return 'retryExport';
  // A blank or corrupted file reads the same on every attempt: the server says so with canReprocess=false.
  return reprocessAllowed && canReprocess(status) ? 'reprocess' : null;
}

/** "N destination(s) retried" or why nothing was retried, for a notice. */
export function describeExportRetry(retried: number, stillRetrying: number): string {
  if (retried > 0) return `Export retried for ${retried} destination${retried === 1 ? '' : 's'}.`;
  if (stillRetrying > 0) return 'The export is already being retried automatically.';
  return 'No failed export to retry.';
}

type Props = {
  documentId: string;
  status: string | null | undefined;
  exportStatus?: string | null;
  reprocessing?: boolean;
  /** false when the server says reprocessing cannot help (blank or corrupted file). */
  canReprocess?: boolean;
  /** Shown instead of the Reprocess button when it is withheld, e.g. "Upload a new valid document." */
  onReprocess: (documentId: string) => void;
  onNotice: (text: string, retried: boolean) => void;
  /** Button style. Defaults to the small outline row button; the document viewer passes its header button style. */
  className?: string;
};

export function DocumentRowAction({ documentId, status, exportStatus, reprocessing, canReprocess: reprocessAllowed = true, onReprocess, onNotice, className = 'e-btn e-small e-outline document-row-action' }: Props) {
  const [busy, setBusy] = useState(false);
  const action = rowActionFor(status, exportStatus, reprocessing, reprocessAllowed);
  if (!action) return null;

  if (action === 'reprocess') {
    return (
      <ButtonComponent type="button" cssClass={className} onClick={() => onReprocess(documentId)}>
        Reprocess
      </ButtonComponent>
    );
  }

  const retry = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { retried, stillRetrying } = await retryFailedExportsForDocument(documentId);
      onNotice(describeExportRetry(retried, stillRetrying), retried > 0);
    } catch (error) {
      onNotice(error instanceof Error && error.message ? error.message : 'Unable to retry the export. Please try again.', false);
    } finally {
      setBusy(false);
    }
  };

  return (
    // The label and style stay the same while retrying (a quick request), so the buttons beside it do not jump or flash;
    // aria-busy tells assistive technology, and a second click is ignored until the first finishes.
    <ButtonComponent type="button" cssClass={className} aria-busy={busy} style={busy ? { cursor: 'progress' } : undefined} onClick={() => { void retry(); }}>
      Retry Export
    </ButtonComponent>
  );
}
