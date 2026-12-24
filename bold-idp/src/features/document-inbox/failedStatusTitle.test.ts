import { describe, expect, it } from 'vitest';
import { DEFAULT_FAILURE_REASON } from '@/models/failureMapping';
import { failedStatusTitle } from './failedStatusTitle';

describe('failedStatusTitle', () => {
  it('shows the server failure reason on a Failed status', () => {
    const reason = 'Document processing failed because all pages are blank.';
    expect(failedStatusTitle({ repositoryStatus: 'Failed', failureReason: reason })).toBe(reason);
  });
  it('falls back to the generic reason when an older server sends none', () => {
    expect(failedStatusTitle({ repositoryStatus: 'Failed', failureReason: null })).toBe(DEFAULT_FAILURE_REASON);
    expect(failedStatusTitle({ repositoryStatus: 'Failed', failureReason: '  ' })).toBe(DEFAULT_FAILURE_REASON);
  });
  it('adds no hover to other statuses', () => {
    expect(failedStatusTitle({ repositoryStatus: 'ReviewRequired', failureReason: 'stale' })).toBeUndefined();
  });
});
