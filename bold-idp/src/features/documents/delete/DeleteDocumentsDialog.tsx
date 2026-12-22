import { useState } from 'react';
import { ModalShell } from '@/features/schema-management/catalog/components/ModalShell';
import { ButtonComponent, CheckBoxComponent } from '@/modules/document-repository/components/syncfusion';
import { deleteDocuments, type DeleteResult } from '@/services/document.service';

/** States the server will not delete: still processing. In review is checked by the server (someone may be reviewing it). */
export function canDeleteStatus(status: string | null | undefined): boolean {
  return status !== 'Processing' && status !== 'Uploaded';
}

/** One line for the page's notice: how many were deleted and why any were not. */
export function describeDeleteResult(result: DeleteResult): string {
  const { deleted, skipped, filesNotRemoved } = result;
  const parts = [deleted.length === 0 ? 'No document was deleted.' : `${deleted.length} document${deleted.length === 1 ? ' was' : 's were'} deleted.`];
  if (skipped.length > 0) {
    const reasons = Array.from(new Set(skipped.map((s) => s.reason)));
    parts.push(`${skipped.length} not deleted: ${reasons.join(' ')}`);
  }
  if (filesNotRemoved.length > 0) parts.push(`${filesNotRemoved.length} stored file${filesNotRemoved.length === 1 ? '' : 's'} could not be removed; an administrator has been notified in the log.`);
  return parts.join(' ');
}

type Props = {
  documents: Array<{ documentId: string; fileName: string }>;
  onClose: () => void;
  onDone: (result: DeleteResult) => void;
};

/**
 * Confirms a permanent delete. The document, its extracted data and reviews and its stored file are removed and cannot be
 * recovered; the review audit history is kept. The person must tick "I understand" first.
 */
export function DeleteDocumentsDialog({ documents, onClose, onDone }: Props) {
  const [busy, setBusy] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = documents.length;
  const single = count === 1;

  async function submit() {
    if (busy || !understood || count === 0) return;
    setBusy(true);
    setError(null);
    try {
      onDone(await deleteDocuments(documents.map((d) => d.documentId)));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Unable to delete. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell label="Delete Documents Dialog" width="500px" role="alertdialog" onClose={() => { if (!busy) onClose(); }}>
      <h2>{single ? 'Delete document?' : `Delete ${count} documents?`}</h2>
      <p>
        {single ? <strong>{documents[0].fileName}</strong> : `${count} documents`} will be removed permanently: the file, the extracted
        data and the review. This cannot be undone. The audit history is kept. Documents still processing or being reviewed are skipped.
      </p>
      <CheckBoxComponent label="I understand this cannot be undone" checked={understood} change={(e: { checked?: boolean }) => setUnderstood(!!e.checked)} />
      {error ? <p role="alert" style={{ color: '#b42318' }}>{error}</p> : null}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
        <ButtonComponent type="button" disabled={busy} onClick={onClose}>Cancel</ButtonComponent>
        <ButtonComponent type="button" cssClass="e-danger" disabled={busy || !understood} aria-busy={busy} onClick={() => { void submit(); }}>
          {busy ? 'Deleting…' : single ? 'Delete' : `Delete ${count}`}
        </ButtonComponent>
      </div>
    </ModalShell>
  );
}
