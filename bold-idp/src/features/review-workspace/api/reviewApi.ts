// S-004R review endpoint functions (WP-CS004R-02), one per §21.1 operation.
// Thin: fetch + types only. View-model mapping lives in mappers/reviewMappers.ts.

import { reviewRequest } from './reviewHttpClient';
import { buildApiUrl } from '@/services/apiRoutes';
import { authorizationHeader } from '@/services/httpBase';
import type {
  ReviewHeartbeatResponse,
  ReviewUnlockReason,
  ApproveReviewRequest,
  ApproveReviewResponse,
  ChooseReviewSchemaRequest,
  ChooseReviewSchemaResponse,
  AssignableReviewer,
  AssignReviewRequest,
  AssignReviewResponse,
  ReassignReviewRequest,
  ReassignReviewResponse,
  RejectReviewRequest,
  RejectReviewResponse,
  ReviewAuditResponse,
  ReviewLockResponse,
  ReviewQueueResponse,
  ReviewStatsResponse,
  ReviewWorkspaceResponse,
  ReviewWorkspaceValidation,
  FieldChange,
  SaveReviewDraftRequest,
  SaveReviewDraftResponse,
} from '../types/review';

export type ReviewQueueQuery = {
  page?: number;
  pageSize?: number;
  status?: string[];
  reason?: string[];
  assignedTo?: string;
  search?: string;
  updatedFrom?: string;
  updatedTo?: string;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
};

export async function getReviewQueue(query: ReviewQueueQuery = {}, signal?: AbortSignal) {
  return reviewRequest<ReviewQueueResponse>('/reviews', {
    query: {
      page: query.page,
      pageSize: query.pageSize,
      status: query.status,
      reason: query.reason,
      assignedTo: query.assignedTo,
      search: query.search,
      updatedFrom: query.updatedFrom,
      updatedTo: query.updatedTo,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
    },
    signal,
  });
}

export async function getReviewWorkspace(reviewId: string, signal?: AbortSignal) {
  return reviewRequest<ReviewWorkspaceResponse>(`/reviews/${reviewId}/workspace`, { signal });
}

export async function acquireReviewLock(
  reviewId: string,
  correlationId?: string,
  session?: { sessionId?: string; lockGeneration?: number; newSession?: boolean },
) {
  const body = { ...(correlationId ? { correlationId } : {}), ...(session ?? {}) };
  return reviewRequest<ReviewLockResponse>(`/reviews/${reviewId}/lock`, {
    method: 'POST',
    body: Object.keys(body).length ? body : undefined,
  });
}

export async function heartbeatReviewLock(
  reviewId: string,
  body: { sessionId: string; lockGeneration: number; userActive: boolean },
) {
  return reviewRequest<ReviewHeartbeatResponse>(`/reviews/${reviewId}/lock/heartbeat`, { method: 'POST', body });
}

export async function releaseReviewLock(reviewId: string, session?: { sessionId?: string; reason?: ReviewUnlockReason }) {
  return reviewRequest<void>(`/reviews/${reviewId}/unlock`, {
    method: 'POST',
    body: session?.sessionId || session?.reason ? { ...session } : undefined,
  });
}

/**
 * Best-effort unlock that survives page close / logout: fetch with keepalive and the auth header.
 * Never throws; the server lease is authoritative.
 */
export function releaseReviewLockKeepalive(reviewId: string, sessionId: string | undefined, reason: ReviewUnlockReason) {
  try {
    void fetch(buildApiUrl(`/api/v1/reviews/${reviewId}/unlock`), {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', ...authorizationHeader() },
      body: JSON.stringify({ sessionId, reason }),
    }).catch(() => undefined);
  } catch {
    // ignore: expiry releases the lock
  }
}

export async function saveReviewDraft(reviewId: string, request: SaveReviewDraftRequest) {
  return reviewRequest<SaveReviewDraftResponse>(`/reviews/${reviewId}/draft`, {
    method: 'POST',
    body: { ...request },
  });
}

/** Runs the schema's rules on the draft plus these unsaved changes. Saves nothing. */
export async function validateReview(reviewId: string, modifiedFields: FieldChange[], signal?: AbortSignal) {
  return reviewRequest<ReviewWorkspaceValidation | null>(`/reviews/${reviewId}/validate`, {
    method: 'POST',
    body: { modifiedFields },
    signal,
  });
}

export async function approveReview(reviewId: string, request: ApproveReviewRequest) {
  return reviewRequest<ApproveReviewResponse>(`/reviews/${reviewId}/approve`, {
    method: 'POST',
    body: { ...request },
  });
}

/** 0001: picks the schema of the reviewed document. */
export async function chooseReviewSchema(reviewId: string, request: ChooseReviewSchemaRequest) {
  return reviewRequest<ChooseReviewSchemaResponse>(`/reviews/${reviewId}/schema`, {
    method: 'POST',
    body: { ...request },
  });
}

export async function rejectReview(reviewId: string, request: RejectReviewRequest) {
  return reviewRequest<RejectReviewResponse>(`/reviews/${reviewId}/reject`, {
    method: 'POST',
    body: { ...request },
  });
}

/** People a review can be assigned to (needs Review.Assign). */
export async function getAssignableReviewers(signal?: AbortSignal) {
  return reviewRequest<AssignableReviewer[]>('/reviews/reviewers', { signal });
}

export async function assignReview(reviewId: string, request: AssignReviewRequest) {
  return reviewRequest<AssignReviewResponse>(`/reviews/${reviewId}/assign`, {
    method: 'POST',
    body: { ...request },
  });
}

export async function reassignReview(reviewId: string, request: ReassignReviewRequest) {
  return reviewRequest<ReassignReviewResponse>(`/reviews/${reviewId}/reassign`, {
    method: 'POST',
    body: { ...request },
  });
}

export type ReviewAuditQuery = { page?: number; pageSize?: number; eventType?: string; fieldId?: string };

export async function getReviewAudit(reviewId: string, query: ReviewAuditQuery = {}, signal?: AbortSignal) {
  return reviewRequest<ReviewAuditResponse>(`/reviews/${reviewId}/audit`, { query, signal });
}

export async function getReviewStats(signal?: AbortSignal) {
  return reviewRequest<ReviewStatsResponse>('/reviews/stats', { signal });
}