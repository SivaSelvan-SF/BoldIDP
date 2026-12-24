// What happens after a review is completed (approved) or rejected: refresh everything that shows the document,
// tell the reviewer, and return them to the Review Queue so they can continue with the next item.

import { hashKey, type QueryClient } from '@tanstack/react-query';
import { notifyDocumentRepositoryChanged } from '@/services/document.service';
import { reviewQueryKeys } from '../queries/reviewWorkspaceView.queries';

export type ReviewOutcomeKind = 'approved' | 'rejected';

/** Shown in the queue after another schema was picked. */
export const schemaPickedMessage = (schemaName: string) => `${schemaName} was picked. The document is being matched again and gets a new review.`;

export const COMPLETION_MESSAGES: Record<ReviewOutcomeKind, string> = {
  approved: 'Document completed successfully.',
  rejected: 'Document rejected successfully.',
};

export const PENDING_MESSAGES: Record<ReviewOutcomeKind, string> = {
  approved: 'Completing Review...',
  rejected: 'Rejecting Document...',
};

/** Queries behind the review queue, its counts, the sidebar badge, the repository list/cards and the review stats. */
const REFRESH_KEYS: ReadonlyArray<readonly string[]> = [
  ['reviewQueue'],
  ['reviews'],
  ['documents'],
  ['repository'],
  ['dashboard-summary'],
];

export async function refreshAfterReviewOutcome(queryClient: QueryClient, reviewId?: string) {
  // Each query once: the ['reviews'] prefix also matches this review's workspace, which is reloaded on its own.
  const workspaceKey = reviewId ? hashKey(reviewQueryKeys.workspace(reviewId)) : null;
  await Promise.all([
    ...(reviewId ? [queryClient.invalidateQueries({ queryKey: reviewQueryKeys.workspace(reviewId) })] : []),
    ...REFRESH_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey: [...queryKey], predicate: (query) => query.queryHash !== workspaceKey })),
  ]);
  // The Dashboard keeps its own copy of the documents; this reloads it, and the pipeline figures, without a page refresh.
  notifyDocumentRepositoryChanged({ reviewDataRefreshed: true });
}

/** Queue URL, keeping the filter/search/page the reviewer came from when it is known. */
export function reviewQueueUrl(fromQueue?: string | null) {
  return `/reviews/queue${fromQueue ?? ''}`;
}

/** Clear text for a 423 by its server reason. Unsaved edits stay visible but cannot be saved without a new lock. */
export function lockLostMessage(info: { reason?: string; lockedByName?: string } = {}): string {
  switch (info.reason) {
    case 'held-by-other':
      return `This document is being reviewed by ${info.lockedByName ?? 'another reviewer'}. Your edits cannot be saved.`;
    case 'session-replaced':
      return 'Your review session was replaced by another tab or window. Your edits cannot be saved without a new lock.';
    case 'released-by-admin':
      return 'An administrator released your review lock. Your edits cannot be saved without a new lock.';
    default:
      return 'Your review session ended. Your edits stay visible until you leave but cannot be saved without a new lock. Use Re-open to continue.';
  }
}

/** Text for a 409 stale-rowVersion save conflict. */
export const SAVE_CONFLICT_MESSAGE = 'This review was changed elsewhere since you opened it. Refresh to load the latest version.';

/** The text shown after a Save Draft attempt (null = nothing was sent, so nothing to say). */
export function saveDraftNotice(outcome: { kind: string; reason?: string; lockedByName?: string; message?: string; fieldErrors?: Array<{ message: string }>; currentStatus?: string } | null):
  { tone: 'success' | 'error'; text: string } | null {
  if (!outcome) return null;
  switch (outcome.kind) {
    case 'saved': return { tone: 'success', text: 'Draft saved.' };
    case 'validation': return { tone: 'error', text: outcome.fieldErrors?.[0]?.message ? `Draft not saved: ${outcome.fieldErrors[0].message}` : 'Draft not saved: a value was rejected by the server.' };
    case 'conflict': return { tone: 'error', text: outcome.currentStatus ? `Draft not saved: this review is already ${outcome.currentStatus}. Refresh the page.` : `Draft not saved: ${SAVE_CONFLICT_MESSAGE}` };
    case 'lock-lost': return { tone: 'error', text: `Draft not saved: ${lockLostMessage(outcome)}` };
    case 'forbidden': return { tone: 'error', text: 'Draft not saved: you do not have permission to edit this review.' };
    default: return { tone: 'error', text: outcome.message ? `Draft not saved: ${outcome.message}` : 'Draft not saved. Try again.' };
  }
}

/**
 * The text shown for a failed approve / reject. The server's own message wins; a generic line is used only when
 * the server sent none.
 */
export function outcomeErrorMessage(
  result: { kind: string; [key: string]: unknown } | null,
  action: ReviewOutcomeKind | 'picked',
): string | null {
  if (!result || result.kind === action) return null;
  const verb = action === 'approved' ? 'approve' : action === 'rejected' ? 'reject' : 'pick a schema for';
  switch (result.kind) {
    case 'validation': {
      const unmatched = (result.unmatched as Array<{ message?: string }> | undefined) ?? [];
      const fields = (result.fieldErrors as Array<{ message?: string }> | undefined) ?? [];
      return unmatched[0]?.message ?? fields[0]?.message ?? (result.detail as string | undefined) ?? `The server could not ${verb} this document.`;
    }
    case 'conflict': {
      const status = result.currentStatus as string | undefined;
      return status ? `This review is already ${status}. Refresh the page.` : 'This review changed since you opened it. Refresh and try again.';
    }
    case 'lock-lost': return lockLostMessage(result as { reason?: string; lockedByName?: string });
    case 'forbidden': return `You do not have permission to ${verb} this review.`;
    case 'error': return (result.message as string | undefined) || `Unable to ${verb} this document.`;
    default: return null;
  }
}
