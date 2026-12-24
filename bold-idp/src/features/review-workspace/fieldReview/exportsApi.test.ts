import { describe, expect, it } from 'vitest';
import { latestExportIdByDocument, latestExportStatusByDocument } from './exportsApi';
import { QUEUE_COLUMN_WIDTHS } from '../pages/ReviewQueuePage';
import { REPOSITORY_COLUMNS, REPOSITORY_COLUMNS_WITH_EXPORT } from '../../document-inbox/pages/repositoryColumns';

const item = (documentId: string, status: string) => ({ id: `e-${documentId}-${status}`, documentId, status, attempts: 1, createdOn: '', updatedOn: '' });

describe('export list join', () => {
  it('keeps the first (newest) export per document', () => {
    const map = latestExportStatusByDocument([item('d1', 'Exported'), item('d1', 'Failed'), item('d2', 'Pending')]);
    expect(map.get('d1')).toBe('Exported');
    expect(map.get('d2')).toBe('Pending');
    expect(map.get('d3')).toBeUndefined();
  });
});

describe('a document with several destinations', () => {
  const to = (id: string, destinationId: string, status: string) => ({ ...item('d1', status), id, destinationId });

  it('shows a failed destination even when another destination succeeded', () => {
    const items = [to('e3', 'sftp', 'Exported'), to('e2', 'erp', 'FailedPermanent'), to('e1', 'db', 'Pending')];
    expect(latestExportStatusByDocument(items).get('d1')).toBe('FailedPermanent');
    expect(latestExportIdByDocument(items).get('d1')).toBe('e2');
  });

  it('shows an export that still waits, and Exported only when every destination has it', () => {
    expect(latestExportStatusByDocument([to('e2', 'sftp', 'Exported'), to('e1', 'db', 'Pending')]).get('d1')).toBe('Pending');
    expect(latestExportStatusByDocument([to('e2', 'sftp', 'Exported'), to('e1', 'db', 'Exported')]).get('d1')).toBe('Exported');
  });

  it('an error without a destination counts until a later export replaces it', () => {
    expect(latestExportStatusByDocument([to('e1', '', 'FailedPermanent')]).get('d1')).toBe('FailedPermanent');
    expect(latestExportStatusByDocument([to('e2', 'sftp', 'Exported'), to('e1', '', 'FailedPermanent')]).get('d1')).toBe('Exported');
  });
});

describe('column plans total 100% so columns split the grid evenly', () => {
  it('review queue plans', () => {
    expect(QUEUE_COLUMN_WIDTHS.base.reduce((a, b) => a + b, 0)).toBe(100);
    expect(QUEUE_COLUMN_WIDTHS.withExport.reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('documents plans', () => {
    expect(REPOSITORY_COLUMNS.reduce((a, c) => a + c.width, 0)).toBe(100);
    expect(REPOSITORY_COLUMNS_WITH_EXPORT.reduce((a, c) => a + c.width, 0)).toBe(100);
  });
});
