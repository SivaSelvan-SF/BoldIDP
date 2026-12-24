import { DEFAULT_FAILURE_REASON } from '@/models/failureMapping';
import type { RepositoryInboxDocument } from '@/modules/document-repository/types';

/** Hover text of a Failed status in the Documents list: the server's failure reason, or the generic one from older servers that do not send it. */
export function failedStatusTitle(row: Pick<RepositoryInboxDocument, 'repositoryStatus' | 'failureReason'>): string | undefined {
  if (row.repositoryStatus !== 'Failed') return undefined;
  return row.failureReason?.trim() || DEFAULT_FAILURE_REASON;
}
