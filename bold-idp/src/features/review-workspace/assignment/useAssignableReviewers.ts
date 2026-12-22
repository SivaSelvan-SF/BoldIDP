// Reviewer directory for the Assign / Reassign dialog: active users with a review role and how many open reviews each holds.
// Replaces the Phase 1 "assign to me only" provider. When the server has no directory yet (older server: 404),
// the dialog falls back to the caller alone, which is what Phase 1 offered.

import { useQuery } from '@tanstack/react-query';
import { getAssignableReviewers } from '../api/reviewApi';
import { ReviewApiError } from '../api/reviewHttpClient';
import type { ReviewerChoice } from '../components/ReviewOutcomeDialogs';

export const assignableReviewersKey = ['reviews', 'assignable-reviewers'] as const;

export type ReviewerDirectory = {
  reviewers: ReviewerChoice[];
  loading: boolean;
  /** True when the server answered with a directory (false: fallback to the caller only). */
  fromDirectory: boolean;
};

/**
 * @param enabled load only while the dialog can be opened (needs Review.Assign)
 * @param self the signed-in user, marked "You" and used as the fallback
 * @param currentAssigneeId the person who has the review now; shown but not selectable
 */
export function useAssignableReviewers(
  enabled: boolean,
  self: { id: string; displayName: string } | null,
  currentAssigneeId?: string | null,
): ReviewerDirectory {
  const query = useQuery({
    queryKey: assignableReviewersKey,
    enabled,
    staleTime: 30_000,
    retry: (count, error) => !(error instanceof ReviewApiError && error.status < 500) && count < 2,
    queryFn: async ({ signal }) => (await getAssignableReviewers(signal)).data,
  });

  if (query.data) {
    return {
      fromDirectory: true,
      loading: false,
      reviewers: query.data.map((r) => ({
        id: r.userId,
        displayName: r.name,
        role: r.roles.join(', '),
        openReviews: r.openReviews,
        isSelf: r.userId === self?.id,
        disabledReason: r.userId === currentAssigneeId ? 'Current reviewer' : undefined,
      })),
    };
  }

  const fallback: ReviewerChoice[] = self
    ? [{ id: self.id, displayName: self.displayName, isSelf: true, disabledReason: self.id === currentAssigneeId ? 'Current reviewer' : undefined }]
    : [];
  return { fromDirectory: false, loading: enabled && query.isPending, reviewers: fallback };
}
