import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/services/document.service', () => ({ deleteDocuments: vi.fn() }));
import { deleteDocuments } from '@/services/document.service';
import { DeleteDocumentsDialog, canDeleteStatus, describeDeleteResult } from './DeleteDocumentsDialog';

describe('DeleteDocumentsDialog', () => {
  it('needs "I understand" before deleting, then reports the result', async () => {
    const result = { deleted: ['d1'], skipped: [], filesNotRemoved: [] };
    vi.mocked(deleteDocuments).mockResolvedValue(result);
    const onDone = vi.fn();
    render(<DeleteDocumentsDialog documents={[{ documentId: 'd1', fileName: 'IDcard.png' }]} onClose={vi.fn()} onDone={onDone} />);

    const button = screen.getByRole('button', { name: 'Delete' });
    expect(button).toBeDisabled();
    fireEvent.click(screen.getByLabelText('I understand this cannot be undone'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Delete' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledWith(result));
    expect(deleteDocuments).toHaveBeenCalledWith(['d1']);
  });

  it('describes deleted and skipped documents', () => {
    expect(describeDeleteResult({ deleted: ['a', 'b'], skipped: [{ documentId: 'c', reason: 'Still processing.' }], filesNotRemoved: [] }))
      .toBe('2 documents were deleted. 1 not deleted: Still processing.');
  });

  it('does not offer documents still processing', () => {
    expect(canDeleteStatus('Processing')).toBe(false);
    expect(canDeleteStatus('ReviewRequired')).toBe(true);
  });
});
