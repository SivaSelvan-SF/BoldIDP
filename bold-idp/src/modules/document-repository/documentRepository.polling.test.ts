import { describe, expect, it } from 'vitest';
import { isRepositoryItemStillProcessing } from './documentRepository.queries';

describe('Documents grid auto-refresh', () => {
  it('keeps refreshing while the server is still working on a document', () => {
    expect(isRepositoryItemStillProcessing('Uploaded')).toBe(true);
    expect(isRepositoryItemStillProcessing('Queued')).toBe(true);
    expect(isRepositoryItemStillProcessing('Processing', 'ExtractionProcessing')).toBe(true);
    expect(isRepositoryItemStillProcessing('Processing')).toBe(true);
  });

  it('stops when processing has finished', () => {
    expect(isRepositoryItemStillProcessing('Processing', 'ExtractionCompleted')).toBe(false);
    for (const status of ['ReviewRequired', 'Ready', 'Completed', 'Failed', 'Rejected']) {
      expect(isRepositoryItemStillProcessing(status)).toBe(false);
    }
  });

  it('does not refresh for ever because of an Archived or unknown status', () => {
    expect(isRepositoryItemStillProcessing('Archived')).toBe(false);
    expect(isRepositoryItemStillProcessing('SomethingNew')).toBe(false);
    expect(isRepositoryItemStillProcessing(undefined)).toBe(false);
  });
});
