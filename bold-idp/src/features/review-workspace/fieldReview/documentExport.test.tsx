// Work item 0001: the export status the server sends with each document.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentExportStatus } from './DocumentExportStatus';
import { retryStatus, type DocumentExport } from './documentExport';
import { retryFailedExportsForDocument } from './exportsApi';
import { requestJson } from '@/services/apiClient';

vi.mock('@/services/apiClient', () => ({ requestJson: vi.fn() }));
const make = (status: string, counts: Partial<DocumentExport> = {}): DocumentExport => {
  const all = { delivered: 0, failed: 0, paused: 0, sending: 0, ...counts };
  return { status, ...all, total: all.delivered + all.failed + all.paused + all.sending, exportId: 'x1', canRetry: all.failed > 0, ...counts };
};

describe('document export status', () => {
  it.each([
    ['Partly exported', make('PartlyExported', { delivered: 2, failed: 1, paused: 1 }), '1 failed', '2 of 4 delivered, 1 paused'],
    ['Waiting (paused)', make('Waiting', { failed: 1, paused: 1 }), '1 failed', '0 of 2 delivered, 1 paused'],
    ['Exporting', make('Exporting', { delivered: 1, failed: 2, sending: 1 }), '2 failed', '1 of 4 delivered, 1 being sent'],
  ])('%s still shows the failure and the counts', (label, value, failed, counts) => {
    render(<DocumentExportStatus value={value} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByText(failed)).toBeInTheDocument();
    expect(screen.getByText(counts)).toBeInTheDocument();
  });

  it('says "Export Failed" once when all failed, and nothing more when all were delivered', () => {
    const { rerender } = render(<DocumentExportStatus value={make('ExportFailed', { failed: 2 })} />);
    expect(screen.getByRole('status')).toHaveTextContent(/^🔴 Export Failed$/u);
    rerender(<DocumentExportStatus value={make('Exported', { delivered: 3 })} />);
    expect(screen.getByRole('status')).toHaveTextContent(/^🟢 Exported$/u);
    rerender(<DocumentExportStatus value={null} />);
    expect(screen.getByRole('status')).toHaveTextContent(/Not Exported/);
  });

  it('opens the export only when the page allows it', async () => {
    const open = vi.fn();
    const { rerender } = render(<DocumentExportStatus value={make('ExportFailed', { failed: 1 })} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    rerender(<DocumentExportStatus value={make('ExportFailed', { failed: 1 })} onOpen={open} />);
    await userEvent.click(screen.getByRole('button'));
    expect(open).toHaveBeenCalledWith('x1');
  });

  it('offers a retry only when it can work and the person may retry', () => {
    const failed = make('PartlyExported', { delivered: 1, failed: 1 });
    expect(retryStatus(failed, true)).toBe('ExportFailed');
    expect(retryStatus(failed, false)).toBeNull();
    expect(retryStatus({ ...failed, canRetry: false }, true)).toBeNull();
  });
});

describe('Retry Export of a document', () => {
  beforeEach(() => vi.mocked(requestJson).mockReset());
  it('leaves out the export of a deleted destination', async () => {
    const row = (id: string, canRetry: boolean) => ({ id, documentId: 'd', destinationId: id, status: 'FailedPermanent', canRetry, createdOn: '2026-12-22', attempts: 3 });
    vi.mocked(requestJson).mockResolvedValue({ items: [row('gone', false), row('erp', true)] });
    expect(await retryFailedExportsForDocument('d')).toEqual({ retried: 1, stillRetrying: 0 });
    const retried = vi.mocked(requestJson).mock.calls.map(([url]) => String(url)).filter((url) => url.endsWith('/retry'));
    expect(retried).toHaveLength(1);
    expect(retried[0]).toContain('erp');
  });
});
