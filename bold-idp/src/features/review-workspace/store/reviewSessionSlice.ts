// S-004R review session state — the review-specific slice (lock, draft/dirty, notes, conflicts).
// Isolated from the existing selection-only `reviewWorkspaceSelectionSlice` per Architecture Lock D09.
// Scope: WP-CS004R-01 foundation (state shape + reset on reviewId change). Mutations come with WP-CS004R-07/08.

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type ReviewSessionStatus = 'idle' | 'viewing' | 'locked' | 'editing';

export type ReviewLockState = {
  lockedBy: string;
  lockedByName: string;
  acquiredAt: string;
  expiresAt: string;
  isOwnedByCaller: boolean;
  /** Phase 1: this tab's lock session; sent with saves/decisions/heartbeats. */
  sessionId?: string;
  lockGeneration?: number;
  /** Server timings in seconds (defaults apply when the server omits them). */
  heartbeatSeconds?: number;
  inactivityWarningSeconds?: number;
  inactivityTimeoutSeconds?: number;
} | null;

export type ReviewSessionReadOnlyCause =
  | 'other-owner' | 'no-permission' | 'assigned-else' | 'terminal' | 'expired'
  | 'session-expired' | 'session-replaced' | 'released-by-admin' | 'inactive' | 'connection-lost';

export type ReviewSessionState = {
  reviewId: string | null;
  status: ReviewSessionStatus;
  readOnlyCause?: ReviewSessionReadOnlyCause;
  lock: ReviewLockState;
  /** rowVersion per open workspace; server-owned opaque value (Architecture Lock §12). */
  rowVersion: string | null;
  dirtyFields: string[];
  notesDirty: boolean;
  lastSavedAt: string | null;
  saving: boolean;
};

const initialSessionState: ReviewSessionState = {
  reviewId: null,
  status: 'idle',
  lock: null,
  rowVersion: null,
  dirtyFields: [],
  notesDirty: false,
  lastSavedAt: null,
  saving: false,
};

/** Causes that mean "this tab's lock session ended" (as opposed to never having had the lock). */
export const SESSION_ENDED_CAUSES: ReadonlyArray<ReviewSessionReadOnlyCause> = [
  'session-expired', 'session-replaced', 'released-by-admin', 'inactive',
];

/** Maps the 423 problem `reason` to the session cause. */
export function causeFromLockReason(reason: string | undefined): ReviewSessionReadOnlyCause {
  switch (reason) {
    case 'held-by-other': return 'other-owner';
    case 'session-replaced': return 'session-replaced';
    case 'released-by-admin': return 'released-by-admin';
    default: return 'session-expired';
  }
}

/**
 * Cause of a 423 for a tab that held a lock. After a take-over the server answers `session-replaced` whoever took the lock, so the
 * holder it names decides: someone else means "under review by X", not "opened in another tab".
 */
export function causeFromLockProblem(
  problem: { reason?: string; lockedBy?: string } | null | undefined,
  previousHolder: string | undefined,
): ReviewSessionReadOnlyCause {
  if (problem?.lockedBy && previousHolder && problem.lockedBy !== previousHolder) return 'other-owner';
  return causeFromLockReason(problem?.reason);
}

/**
 * True while the caller owns the lock and may edit / act. Editing a field moves the status from 'locked' to
 * 'editing', so both must count; checking 'locked' alone disabled every action after the first keystroke.
 */
export function isLockOwnedAndActive(session: Pick<ReviewSessionState, 'status' | 'lock'>): boolean {
  return Boolean(session.lock?.isOwnedByCaller) && (session.status === 'locked' || session.status === 'editing');
}

const reviewSessionSlice = createSlice({
  name: 'reviewSession',
  initialState: initialSessionState,
  reducers: {
    /** Seed/switch workspace. Resets all session state when the reviewId changes. */
    sessionStarted(state, action: PayloadAction<{ reviewId: string; rowVersion: string }>) {
      const sameWorkspace = state.reviewId === action.payload.reviewId;
      if (!sameWorkspace) {
        return {
          ...initialSessionState,
          reviewId: action.payload.reviewId,
          rowVersion: action.payload.rowVersion,
          status: 'viewing',
        };
      }
      // Same workspace: update rowVersion (e.g. after refetch) but never discard dirty edits silently.
      state.rowVersion = action.payload.rowVersion;
    },
    sessionReset() {
      return initialSessionState;
    },
    lockAcquired(state, action: PayloadAction<ReviewLockState>) {
      state.lock = action.payload;
      state.readOnlyCause = undefined;
      // Unsaved edits survive a lock loss; keep 'editing' when they are still pending.
      state.status = action.payload?.isOwnedByCaller
        ? (state.dirtyFields.length > 0 || state.notesDirty ? 'editing' : 'locked')
        : 'viewing';
    },
    /** The server no longer recognises this session (or the client stopped it): editing off, unsaved edits kept. */
    lockLost(state, action: PayloadAction<ReviewSessionReadOnlyCause>) {
      state.lock = null;
      state.readOnlyCause = action.payload;
      state.status = 'viewing';
    },
    /** Heartbeat failed (network/5xx): editing off but the same session may resume once the server confirms it. */
    connectionLost(state) {
      state.readOnlyCause = 'connection-lost';
      state.status = 'viewing';
    },
    /** Heartbeat succeeded again for the same session: resume editing. */
    connectionRestored(state) {
      if (state.readOnlyCause !== 'connection-lost' || !state.lock?.isOwnedByCaller) return;
      state.readOnlyCause = undefined;
      state.status = state.dirtyFields.length > 0 || state.notesDirty ? 'editing' : 'locked';
    },
    lockReleased(state) {
      state.lock = null;
      state.status = 'viewing';
    },
    /** S-004R §12.5: enter read-only mode with the banner cause. */
    readOnly(state, action: PayloadAction<ReviewSessionReadOnlyCause>) {
      state.readOnlyCause = action.payload;
      state.status = 'viewing';
    },
    /** S-004R (WP-CS004R-09): approve/reject completed — review is terminal, read-only. */
    outcomeCompleted(state) {
      state.status = 'viewing';
      state.readOnlyCause = 'terminal';
      state.dirtyFields = [];
      state.notesDirty = false;
      state.saving = false;
    },
    markFieldDirty(state, action: PayloadAction<string>) {
      if (!state.dirtyFields.includes(action.payload)) {
        state.dirtyFields.push(action.payload);
      }
      state.status = 'editing';
    },
    /** Drop dirty ids that have no value behind them (stale after a remount); real edits are never passed here. */
    clearDirtyFields(state) {
      state.dirtyFields = [];
      if (!state.notesDirty) state.status = state.lock ? 'locked' : 'viewing';
    },
    markNotesDirty(state) {
      state.notesDirty = true;
      state.status = 'editing';
    },
    saveStarted(state) {
      state.saving = true;
    },
    saveSucceeded(state, action: PayloadAction<{ savedAt: string; rowVersion: string; dirtyFieldIds?: string[] }>) {
      state.saving = false;
      state.lastSavedAt = action.payload.savedAt;
      state.rowVersion = action.payload.rowVersion;
      state.dirtyFields = [];
      state.notesDirty = false;
      state.status = state.lock ? 'locked' : 'viewing';
    },
    saveFailed(state) {
      state.saving = false;
    },
  },
});

export const reviewSessionActions = reviewSessionSlice.actions;
export const reviewSessionReducer = reviewSessionSlice.reducer;