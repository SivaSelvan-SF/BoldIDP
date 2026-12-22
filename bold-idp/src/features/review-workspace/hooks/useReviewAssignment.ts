// S-004R assignment actions hook (WP-CS004R-10). Client spec §9.3-§9.6.
// Phase 1: assign-to-me via SelfReviewerProvider; picker to others disabled with notice.
// Assign: Review.Assign. Reassign: Review.Assign (+ Review.Manage when locked, §9.4 warning).

import { useCallback, useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { assignReview, reassignReview } from '../api/reviewApi';
import { ReviewApiError, newCorrelationId } from '../api/reviewHttpClient';
import { reviewQueryKeys } from '../queries/reviewWorkspaceView.queries';
import { usePermissions } from '../permissions/usePermissions';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import type { RootState } from '@/store';
import { reviewSessionActions } from '../store/reviewSessionSlice';
import { SelfReviewerProvider, type ReviewerLookupProvider, type ReviewerOption } from '../assignment/ReviewerLookupProvider';

export type AssignmentOutcome =
  | { kind: 'assigned'; assignedToName: string }
  | { kind: 'reassigned'; newReviewer: string }
  | { kind: 'validation'; message: string } // 422
  | { kind: 'conflict'; currentStatus?: string } // 409
  | { kind: 'lock-lost' } // 423
  | { kind: 'forbidden' } // 403
  | { kind: 'not-available' } // Phase 1: picker to others disabled
  | { kind: 'error'; message: string };

export type AssignmentApi = {
  canAssign: boolean;
  canManage: boolean;
  /** Phase 1: only self-assignment; picker for other reviewers is unavailable. */
  pickerAvailable: boolean;
  selfReviewer: ReviewerOption | null;
  limitationNotice: string | null;
  assignToMe: () => Promise<AssignmentOutcome | null>;
  reassignToMe: (reason: string) => Promise<AssignmentOutcome | null>;
  reassignToOther: (reviewerId: string, reason: string) => Promise<AssignmentOutcome | null>;
  /** Assign (or, when the review has an assignee, reassign) to anyone from the reviewer directory, with an optional comment. */
  assignTo: (reviewerId: string, options: { reassign: boolean; notes?: string; reason?: string }) => Promise<AssignmentOutcome | null>;
  submitting: boolean;
};

export function useReviewAssignment(
  reviewId: string | undefined,
  /** Injectable for Phase 2; defaults to the Phase 1 self provider. */
  provider?: ReviewerLookupProvider,
): AssignmentApi {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { canAssign, canManage } = usePermissions();
  const session = useAppSelector((state: RootState) => state.reviewSession);
  const auth = useAppSelector((state: RootState) => state.auth);
  const self = auth.user ? { id: auth.user.userId, displayName: auth.user.userName } : null;

  // Phase 1 provider: self only. Never hard-coded assignment behavior.
  const lookupProvider = useMemo(
    () => provider ?? (self ? new SelfReviewerProvider(self) : null),
    [provider, self],
  );

  const invalidate = async () => {
    if (!reviewId) return;
    await queryClient.invalidateQueries({ queryKey: reviewQueryKeys.workspace(reviewId) });
    await queryClient.invalidateQueries({ queryKey: ['reviews'] });
  };

  const outcomeFromError = useCallback((error: unknown): AssignmentOutcome => {
    if (error instanceof ReviewApiError) {
      if (error.status === 422) return { kind: 'validation', message: error.problem?.detail ?? error.problem?.title ?? 'Assignment failed validation.' };
      if (error.status === 409) return { kind: 'conflict', currentStatus: error.problem?.currentStatus };
      if (error.status === 423) {
        dispatch(reviewSessionActions.readOnly('expired'));
        return { kind: 'lock-lost' };
      }
      if (error.status === 403) return { kind: 'forbidden' };
      return { kind: 'error', message: error.message };
    }
    return { kind: 'error', message: error instanceof Error ? error.message : 'Unable to assign.' };
  }, [dispatch]);

  const assignMutation = useMutation({
    mutationFn: async ({ reviewerId, reassign, reason, notes }: { reviewerId: string; reassign?: boolean; reason?: string; notes?: string }) => {
      if (!reviewId) throw new Error('reviewId is required');
      return reassign
        ? reassignReview(reviewId, { toReviewerId: reviewerId, reason: reason ?? '', notes: notes || undefined, rowVersion: session.rowVersion ?? '', correlationId: newCorrelationId() })
        : assignReview(reviewId, { reviewerId, notes: notes || undefined, rowVersion: session.rowVersion ?? '', correlationId: newCorrelationId() });
    },
  });

  const submit = useCallback(
    async (reviewerId: string, opts: { reassign?: boolean; reason?: string; notes?: string } = {}): Promise<AssignmentOutcome | null> => {
      if (!assignMutation.isPending) void assignMutation.isPending; // track via state below
      try {
        const res = await assignMutation.mutateAsync({ reviewerId, ...opts });
        await invalidate();
        const data = res.data as Partial<{ newReviewer?: string; assignedToName?: string; assignedTo?: string }>;
        return opts.reassign
          ? { kind: 'reassigned', newReviewer: data.newReviewer ?? reviewerId }
          : { kind: 'assigned', assignedToName: data.assignedToName ?? data.assignedTo ?? reviewerId };
      } catch (error) {
        return outcomeFromError(error);
      }
    },
    [assignMutation, invalidate, outcomeFromError],
  );

  const selfOption: ReviewerOption | null = self ? { id: self.id, displayName: self.displayName, isActive: true } : null;

  return {
    canAssign,
    canManage,
    pickerAvailable: lookupProvider?.isAvailable() ?? false,
    selfReviewer: selfOption,
    // The reviewer directory (GET /reviews/reviewers) replaced the Phase 1 self-only picker, so no limitation is shown.
    limitationNotice: null,
    assignToMe: async () => {
      if (!canAssign || !selfOption) return null;
      return submit(selfOption.id);
    },
    reassignToMe: async (reason: string) => {
      if (!canAssign || !selfOption) return null;
      // §9.4: reassigning a locked review requires Review.Manage.
      if (session.lock && !session.lock.isOwnedByCaller && !canManage) return { kind: 'forbidden' };
      return submit(selfOption.id, { reassign: true, reason });
    },
    reassignToOther: async (reviewerId: string, reason: string) => {
      if (!canAssign) return null;
      if (session.lock && !session.lock.isOwnedByCaller && !canManage) return { kind: 'forbidden' };
      return submit(reviewerId, { reassign: true, reason });
    },
    assignTo: async (reviewerId, { reassign, notes, reason }) => {
      if (!canAssign) return null;
      // §9.4: reassigning a review someone else has open requires Review.Manage.
      if (reassign && session.lock && !session.lock.isOwnedByCaller && !canManage) return { kind: 'forbidden' };
      return submit(reviewerId, { reassign, notes, reason: reassign ? (reason || 'Reassigned from the review workspace') : undefined });
    },
    submitting: assignMutation.isPending,
  };
}

