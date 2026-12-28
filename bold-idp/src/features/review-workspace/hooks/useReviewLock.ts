// S-004R review locking hook (WP-CS004R-07) + TASK-0005 Phase 1 session lock.
// Acquisition on open (canWork + NeedsReview/InReview), a per-tab lock session with a 30 s heartbeat,
// activity-based inactivity warning/timeout, 5 s retry after a failed heartbeat, 423 reason mapping,
// read-only mode surface, page-close release (keepalive) and explicit exit release.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { acquireReviewLock, heartbeatReviewLock, releaseReviewLock, releaseReviewLockKeepalive } from '../api/reviewApi';
import { ReviewApiError } from '../api/reviewHttpClient';
import { reviewQueryKeys } from '../queries/reviewWorkspaceView.queries';
import {
  causeFromLockProblem,
  isLockOwnedAndActive,
  reviewSessionActions,
  SESSION_ENDED_CAUSES,
  type ReviewSessionReadOnlyCause,
} from '../store/reviewSessionSlice';
import type { RootState } from '@/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { usePermissions } from '../permissions/usePermissions';
import type { ReviewUnlockReason } from '../types/review';

const DEFAULT_HEARTBEAT_S = 30;
const DEFAULT_WARNING_S = 900; // 15 min idle -> "still reviewing?" dialog
const DEFAULT_TIMEOUT_S = 1200; // 20 min idle -> lock released
const HEARTBEAT_RETRY_MS = 5_000;
const LOCK_POLL_MS = 5_000; // viewers see releases / new owners, and an owner sees a take-over, within seconds
const HANDOFF_TIMEOUT_MS = 30_000; // unanswered hand-off popup closes; never auto-acquires
const ACTIVITY_EVENTS = ['keydown', 'pointerdown', 'scroll'] as const;

export type LockOutcome =
  | { kind: 'acquired'; lock: { lockedBy: string; lockedByName: string; acquiredAt: string; expiresAt: string; isOwnedByCaller: true } }
  | { kind: 'conflict'; lockedBy?: string; lockedByName?: string; expiresAt?: string } // 423 (§12.6)
  | { kind: 'forbidden' } // 403 (§12.7): assignment ownership / permission
  | { kind: 'gone' } // 409: terminal
  | { kind: 'error'; message: string };

export type LockBanner =
  | null
  | { mode: 'owner'; lockedByName: string; expiresAt: string } // §12.3 editable
  | { mode: 'read-only'; cause: ReviewSessionReadOnlyCause; holderName?: string } // §12.5
  | { mode: 'conflict'; lockedByName: string; expiresAt?: string }; // §12.6

function formatClock(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

/** Refresh everything that shows review/lock status outside the open workspace. */
export function invalidateReviewLists(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
  void queryClient.invalidateQueries({ queryKey: ['documents'] });
}

/**
 * Workspace lock lifecycle. Call once per open workspace.
 * `lastActivityAt` (ms epoch) optionally seeds the activity clock.
 */
export function useReviewLock(options: {
  reviewId: string;
  reviewStatus?: 'NeedsReview' | 'InReview' | 'Approved' | 'Rejected';
  canWork: boolean;
  initialLock: { lockedBy: string; lockedByName: string; acquiredAt: string; expiresAt: string; isOwnedByCaller: boolean } | null;
  lastActivityAt?: number;
  onAcquired?: () => void; // refetch workspace (rowVersion changed) per §12.1 step 3
}) {
  const { reviewId, reviewStatus, canWork, initialLock } = options;
  // §12.1: acquisition waits until the workspace (and therefore the session seed) has loaded;
  // acquiring before the first sessionStarted seed would be reset by it (feature validation finding).
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { canWork: permissionCanWork } = usePermissions();
  const lastActivityRef = useRef<number>(options.lastActivityAt ?? Date.now());
  const activeSinceBeatRef = useRef(true);
  const warningShownRef = useRef(false);
  const [inactivitySecondsLeft, setInactivitySecondsLeft] = useState<number | null>(null);
  useEffect(() => {
    if (options.lastActivityAt) lastActivityRef.current = options.lastActivityAt;
  }, [options.lastActivityAt]);

  // Hand-off to read-only viewers: offered only after a refetch confirms the previous lock is gone.
  const viewedOtherHolderRef = useRef(false);
  const skipHandoffRef = useRef(false);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [handoffNotice, setHandoffNotice] = useState<string | null>(null);
  useEffect(() => {
    viewedOtherHolderRef.current = false;
    setHandoffOpen(false);
    setHandoffNotice(null);
  }, [reviewId]);
  useEffect(() => {
    if (!handoffOpen) return undefined;
    const timer = window.setTimeout(() => setHandoffOpen(false), HANDOFF_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [handoffOpen]);

  const session = useAppSelector((state: RootState) => state.reviewSession);
  const lock = session.lock ?? (initialLock && initialLock.isOwnedByCaller ? initialLock : null);
  const beatNowRef = useRef<((active?: boolean) => Promise<void>) | null>(null);
  const lockRef = useRef(session.lock);
  lockRef.current = session.lock;

  // Set synchronously (the mutation's isPending is stale inside a re-run effect, e.g. React StrictMode), so a
  // second newSession request from this same user is never sent: the server would refuse it as held-by-other.
  const acquiringRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const acquire = useMutation({
    mutationFn: async (purpose: 'acquire' | 'renew' | 'reacquire') => {
      if (purpose !== 'renew') acquiringRef.current = true;
      try {
        const res = await acquireReviewLock(
          reviewId,
          undefined,
          purpose === 'renew'
            ? { sessionId: lockRef.current?.sessionId, lockGeneration: lockRef.current?.lockGeneration }
            : { newSession: true },
        );
        if (!mountedRef.current) {
          // The reviewer left while the request was in flight: free the lock it just took so reopening is not a self-lock.
          void releaseReviewLock(reviewId, { sessionId: res.data.sessionId, reason: 'exit' }).catch(() => undefined);
        }
        return res.data;
      } finally {
        acquiringRef.current = false;
      }
    },
    onSuccess: (data, purpose) => {
      if (!mountedRef.current) return; // already released above; do not seed a dead lock into the store
      dispatch(reviewSessionActions.lockAcquired({
        lockedBy: data.lockedBy,
        lockedByName: data.lockedByName,
        acquiredAt: data.acquiredAt,
        expiresAt: data.expiresAt,
        isOwnedByCaller: true,
        sessionId: data.sessionId,
        lockGeneration: data.lockGeneration,
        heartbeatSeconds: data.heartbeatSeconds,
        inactivityWarningSeconds: data.inactivityWarningSeconds,
        inactivityTimeoutSeconds: data.inactivityTimeoutSeconds,
      }));
      lastActivityRef.current = Date.now();
      activeSinceBeatRef.current = true;
      warningShownRef.current = false;
      setInactivitySecondsLeft(null);
      invalidateReviewLists(queryClient);
      if (purpose !== 'renew') options.onAcquired?.(); // §12.1 step 3: refetch for rowVersion
    },
  });

  const release = useMutation({
    mutationFn: async (variables: { sessionId?: string; reason: ReviewUnlockReason }) => {
      await releaseReviewLock(reviewId, variables);
    },
    onMutate: () => {
      dispatch(reviewSessionActions.lockReleased());
    },
    onError: () => {
      // Best-effort unlock (Lock §15): server-side expiry is authoritative.
    },
    onSettled: () => invalidateReviewLists(queryClient),
  });

  // §12.1 acquisition on open.
  useEffect(() => {
    if (!reviewStatus) return; // workspace not loaded yet
    if (reviewStatus !== 'NeedsReview' && reviewStatus !== 'InReview') return;
    if (!canWork && !permissionCanWork) return;
    // This tab already holds (or is acquiring) its own session: the workspace refetch after acquiring flips
    // initialLock to "owned by caller", and a second newSession request would be refused as another tab (423).
    if (acquire.isPending || acquiringRef.current || (lockRef.current?.isOwnedByCaller && lockRef.current.sessionId)) return;
    if (initialLock && !initialLock.isOwnedByCaller) {
      const unexpired = initialLock.expiresAt && new Date(initialLock.expiresAt).getTime() > Date.now();
      if (unexpired) {
        if (viewedOtherHolderRef.current) setHandoffNotice(`${initialLock.lockedByName || 'Another reviewer'} is now reviewing this document.`);
        viewedOtherHolderRef.current = true;
        setHandoffOpen(false);
        dispatch(reviewSessionActions.readOnly('other-owner'));
        return;
      }
    }
    if (!initialLock || initialLock.isOwnedByCaller) {
      // A tab whose session ended (released by an administrator, replaced, expired, inactive) must not take the lock back on
      // its own: it would race the administrator who is taking over. The reviewer uses Re-open.
      if (session.readOnlyCause && SESSION_ENDED_CAUSES.includes(session.readOnlyCause)) return;
      // A viewer who watched someone else review never takes the lock on its own: the server-confirmed release
      // only offers a hand-off, and the viewer must accept it (first accepted request wins on the server).
      if (viewedOtherHolderRef.current && !initialLock) {
        setHandoffNotice(null);
        // The administrator who released the lock themself is not offered the hand-off.
        if (skipHandoffRef.current) skipHandoffRef.current = false;
        else setHandoffOpen(true);
        return;
      }
      acquiringRef.current = true;
      acquire.mutate('acquire');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewId, reviewStatus, canWork, initialLock?.lockedBy, initialLock?.isOwnedByCaller]);

  const sessionId = session.lock?.sessionId;
  const lockGeneration = session.lock?.lockGeneration;
  const isOwner = Boolean(session.lock?.isOwnedByCaller);
  const heartbeatMs = (session.lock?.heartbeatSeconds ?? DEFAULT_HEARTBEAT_S) * 1000;
  const warningMs = (session.lock?.inactivityWarningSeconds ?? DEFAULT_WARNING_S) * 1000;
  const timeoutMs = (session.lock?.inactivityTimeoutSeconds ?? DEFAULT_TIMEOUT_S) * 1000;

  const endSession = useCallback((cause: ReviewSessionReadOnlyCause) => {
    dispatch(reviewSessionActions.lockLost(cause));
    warningShownRef.current = false;
    setInactivitySecondsLeft(null);
    invalidateReviewLists(queryClient);
  }, [dispatch, queryClient]);

  // Lost to another reviewer (told by a heartbeat, a save or a decision): from here on this tab watches them, so a later release
  // is offered as a hand-off, never taken silently.
  const wasOwnerRef = useRef(false);
  useEffect(() => {
    if (wasOwnerRef.current && !isOwner && session.readOnlyCause === 'other-owner') viewedOtherHolderRef.current = true;
    wasOwnerRef.current = isOwner;
  }, [isOwner, session.readOnlyCause]);

  // Heartbeat: every 30 s while this tab owns the lock; 5 s retry after a failure; stops on 423.
  useEffect(() => {
    if (!isOwner) return undefined;
    let stopped = false;
    let inFlight = false;
    let failing = false;
    let retryTimer: number | undefined;

    const beat = async (forceActive?: boolean) => {
      if (stopped || inFlight) return;
      const current = lockRef.current;
      if (!current?.sessionId || current.lockGeneration === undefined) {
        // Older server without lock sessions: fall back to re-acquiring to extend the lease.
        acquire.mutate('renew');
        return;
      }
      inFlight = true;
      const userActive = forceActive ?? (activeSinceBeatRef.current && !warningShownRef.current);
      activeSinceBeatRef.current = false;
      try {
        const res = await heartbeatReviewLock(reviewId, {
          sessionId: current.sessionId,
          lockGeneration: current.lockGeneration,
          userActive,
        });
        if (stopped) return;
        if (failing) {
          failing = false;
          dispatch(reviewSessionActions.connectionRestored()); // server confirmed the same session
        }
        if (lockRef.current && lockRef.current.expiresAt !== res.data.expiresAt) {
          dispatch(reviewSessionActions.lockAcquired({ ...lockRef.current, expiresAt: res.data.expiresAt }));
        }
      } catch (error) {
        if (stopped) return;
        if (error instanceof ReviewApiError && error.status === 423) {
          stopped = true;
          endSession(causeFromLockProblem(error.problem, current.lockedBy));
          void queryClient.invalidateQueries({ queryKey: reviewQueryKeys.workspace(reviewId) }); // who holds it now
          return;
        }
        if (error instanceof ReviewApiError && error.status === 401) {
          stopped = true; // session expiry handling logs the user out
          return;
        }
        failing = true;
        dispatch(reviewSessionActions.connectionLost());
        window.clearTimeout(retryTimer);
        retryTimer = window.setTimeout(() => { void beat(); }, HEARTBEAT_RETRY_MS);
      } finally {
        inFlight = false;
      }
    };

    beatNowRef.current = (active) => beat(active);
    const id = window.setInterval(() => { void beat(); }, heartbeatMs);
    return () => {
      stopped = true;
      beatNowRef.current = null;
      window.clearInterval(id);
      window.clearTimeout(retryTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner, sessionId, lockGeneration, heartbeatMs, reviewId]);

  // Activity tracking + inactivity warning (15 min) and timeout (20 min).
  useEffect(() => {
    if (!isOwner) return undefined;
    const onActivity = () => {
      if (warningShownRef.current) return; // only "Continue Reviewing" dismisses the warning
      lastActivityRef.current = Date.now();
      activeSinceBeatRef.current = true;
    };
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, onActivity, { capture: true, passive: true });
    const tick = window.setInterval(() => {
      const idle = Date.now() - lastActivityRef.current;
      if (idle >= timeoutMs) {
        window.clearInterval(tick);
        const sid = lockRef.current?.sessionId;
        endSession('inactive');
        void releaseReviewLock(reviewId, { sessionId: sid, reason: 'exit' })
          .catch(() => undefined)
          .finally(() => invalidateReviewLists(queryClient));
      } else if (idle >= warningMs) {
        warningShownRef.current = true;
        setInactivitySecondsLeft(Math.max(0, Math.ceil((timeoutMs - idle) / 1000)));
      }
    }, 1000);
    return () => {
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, onActivity, { capture: true });
      window.clearInterval(tick);
    };
  }, [isOwner, sessionId, warningMs, timeoutMs, reviewId, endSession, queryClient]);

  const continueReviewing = useCallback(() => {
    lastActivityRef.current = Date.now();
    activeSinceBeatRef.current = true;
    warningShownRef.current = false;
    setInactivitySecondsLeft(null);
    void beatNowRef.current?.(true);
  }, []);

  // Closing the tab / navigating away: release with keepalive so it survives unload.
  useEffect(() => {
    if (!isOwner || !reviewId) return undefined;
    const onPageHide = () => {
      releaseReviewLockKeepalive(reviewId, lockRef.current?.sessionId, 'pageClose');
    };
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [isOwner, reviewId]);

  // Leaving the workspace (route change/unmount) while holding the lock: release it (reason exit).
  useEffect(() => () => {
    const held = lockRef.current;
    if (held?.isOwnedByCaller && held.sessionId) {
      // Refresh the lists only after the unlock lands, or they reload "In Review" while the release is in flight.
      void releaseReviewLock(reviewId, { sessionId: held.sessionId, reason: 'exit' })
        .catch(() => undefined)
        .finally(() => invalidateReviewLists(queryClient));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewId]);

  // The lock was just released server-side; do not keep it (or an old read-only cause) in the store, or reopening
  // the same review would skip acquisition and run on a dead session.
  useEffect(() => () => { dispatch(reviewSessionActions.sessionReset()); }, [dispatch]);

  // A refused acquisition makes the workspace read-only (in an effect: a render must not update the store).
  const acquireError = acquire.error;
  useEffect(() => {
    if (!(acquireError instanceof ReviewApiError)) return;
    const cause = ({ 423: 'other-owner', 403: 'assigned-else', 409: 'terminal' } as const)[acquireError.status];
    if (cause) dispatch(reviewSessionActions.readOnly(cause));
  }, [acquireError, dispatch]);

  // §12.6/12.7 outcome of the last acquisition attempt.
  const outcome: LockOutcome | null = acquire.isError
    ? (() => {
        const err = acquire.error;
        if (err instanceof ReviewApiError) {
          if (err.status === 423) {
            return { kind: 'conflict', lockedBy: err.problem?.lockedBy, lockedByName: err.problem?.lockedByName, expiresAt: err.problem?.expiresAt };
          }
          if (err.status === 403) {
            return { kind: 'forbidden' };
          }
          if (err.status === 409) {
            return { kind: 'gone' };
          }
          return { kind: 'error', message: err.message };
        }
        return { kind: 'error', message: err instanceof Error ? err.message : 'Lock failed.' };
      })()
    : null;

  const holderName = outcome?.kind === 'conflict'
    ? outcome.lockedByName
    : initialLock && !initialLock.isOwnedByCaller ? initialLock.lockedByName : undefined;

  // §12.5/12.3 banner.
  const banner: LockBanner = lock?.isOwnedByCaller && !session.readOnlyCause
    ? { mode: 'owner', lockedByName: lock.lockedByName, expiresAt: formatClock(lock.expiresAt) }
    : session.readOnlyCause === 'connection-lost'
      ? { mode: 'read-only', cause: 'connection-lost' }
      : outcome?.kind === 'conflict'
        ? { mode: 'conflict', lockedByName: holderName ?? 'another reviewer', expiresAt: outcome.expiresAt ? formatClock(outcome.expiresAt) : undefined }
        : { mode: 'read-only', cause: session.readOnlyCause ?? 'other-owner', holderName };

  const refetchWorkspace = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: reviewQueryKeys.workspace(reviewId) });
  }, [queryClient, reviewId]);

  const watchLock = reviewStatus === 'NeedsReview' || reviewStatus === 'InReview';
  // The workspace says this tab's lock is gone: another reviewer holds it, or it was ours and now nobody does. The answer can
  // also be older than our own lock, so it never ends the session itself: a heartbeat asks the server, and its 423 does.
  const seenOwnLockRef = useRef(false);
  useEffect(() => { seenOwnLockRef.current = false; }, [sessionId]);
  const holderId = initialLock?.lockedBy;
  const heldByCaller = Boolean(initialLock?.isOwnedByCaller);
  const lockInDoubtRef = useRef(false);
  useEffect(() => {
    if (isOwner && heldByCaller) seenOwnLockRef.current = true;
    lockInDoubtRef.current = watchLock && isOwner && !heldByCaller && (Boolean(holderId) || seenOwnLockRef.current);
    if (lockInDoubtRef.current) void beatNowRef.current?.();
  }, [watchLock, isOwner, sessionId, holderId, heldByCaller]);

  // Refetch on focus and every 5 s while the tab is visible: read-only viewers pick up a released lock, and an owner picks up a
  // take-over without waiting for the 30 s heartbeat. The lists are reloaded for viewers on focus and when the holder or status
  // changed, not on every poll (the live heartbeat covers the rest).
  useEffect(() => {
    if (!watchLock) return undefined;
    const refresh = () => { void refetchWorkspace(); if (!isOwner) invalidateReviewLists(queryClient); };
    // A hidden tab needs no updates; showing it again refreshes at once (focus / visibilitychange).
    const poll = () => {
      if (document.visibilityState === 'hidden') return;
      void refetchWorkspace();
      if (lockInDoubtRef.current) void beatNowRef.current?.(); // the last question got no answer; ask again
    };
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    const id = window.setInterval(poll, LOCK_POLL_MS);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(id); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', onVisible); };
  }, [watchLock, isOwner, refetchWorkspace, queryClient]);
  const observed = reviewStatus ? `${reviewId}|${reviewStatus}|${initialLock?.lockedBy ?? ''}` : null;
  const lastObservedRef = useRef<string | null>(null);
  useEffect(() => {
    const previous = lastObservedRef.current;
    lastObservedRef.current = observed;
    // The owner's own lock changes already reload the lists.
    if (previous && observed && previous !== observed && previous.startsWith(`${reviewId}|`) && !isOwner) invalidateReviewLists(queryClient);
  }, [observed, isOwner, reviewId, queryClient]);

  return {
    lock,
    banner,
    outcome,
    isEditable: isLockOwnedAndActive(session) && Boolean(lock?.isOwnedByCaller),
    /** Seconds until the inactivity timeout while the warning is showing; null otherwise. */
    inactivitySecondsLeft,
    continueReviewing,
    /** Hand-off popup (previous reviewer left) and the "X is now reviewing" notice for viewers who did not take over. */
    handoffOpen,
    handoffNotice,
    /** This user just released another reviewer's lock as an administrator: no hand-off popup for them; optionally take the lock. */
    afterAdminRelease: (takeOver: boolean) => {
      skipHandoffRef.current = true;
      setHandoffOpen(false);
      if (takeOver) acquire.mutate('acquire');
    },
    acceptHandoff: () => { setHandoffOpen(false); acquire.mutate('acquire'); },
    declineHandoff: () => setHandoffOpen(false),
    /** True when this tab held a lock session that has ended (expired, replaced, released, inactive). */
    sessionEnded: Boolean(session.readOnlyCause && ['session-expired', 'session-replaced', 'released-by-admin', 'inactive'].includes(session.readOnlyCause)),
    acquire: acquire.mutate,
    reacquire: () => acquire.mutate('reacquire'),
    release: (reason: ReviewUnlockReason = 'exit') => release.mutate({ sessionId: lockRef.current?.sessionId, reason }),
    refetchWorkspace,
  };
}
