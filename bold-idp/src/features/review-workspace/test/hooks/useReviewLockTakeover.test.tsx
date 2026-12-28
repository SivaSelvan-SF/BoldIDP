// Two administrators take one review from each other. The tab that lost the lock must turn read-only as soon as the workspace
// names the new holder (not at the next 30 s heartbeat), must say who has it, and must never take the lock back on its own.
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionActions, reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { ReviewApiError } from '../../api/reviewHttpClient';
import { useReviewLock } from '../../hooks/useReviewLock';
import { useReviewDraftEditor, type DraftEditor, type DraftSaveOutcome } from '../../hooks/useReviewDraftEditor';
import { useReviewOutcome } from '../../hooks/useReviewOutcome';

const api = vi.hoisted(() => ({
  acquireReviewLock: vi.fn(),
  heartbeatReviewLock: vi.fn(),
  releaseReviewLock: vi.fn(),
  releaseReviewLockKeepalive: vi.fn(),
  saveReviewDraft: vi.fn(),
  approveReview: vi.fn(),
  rejectReview: vi.fn(),
  chooseReviewSchema: vi.fn(),
}));
vi.mock('../../api/reviewApi', () => api);

type Lock = Parameters<typeof useReviewLock>[0]['initialLock'];
const expiresAt = () => new Date(Date.now() + 3_600_000).toISOString();
const heldByA = (): Lock => ({ lockedBy: 'a', lockedByName: 'User A', acquiredAt: new Date().toISOString(), expiresAt: expiresAt(), isOwnedByCaller: false });
const heldByMe = (): Lock => ({ ...heldByA()!, lockedBy: 'b', lockedByName: 'User B', isOwnedByCaller: true });
// The server answers session-replaced to any older session, whoever took the lock.
const takenByA = () => new ReviewApiError(423, { type: 't', title: 'Locked', status: 423, reason: 'session-replaced', lockedBy: 'a', lockedByName: 'User A' }, undefined);
const released = () => new ReviewApiError(423, { type: 't', title: 'Locked', status: 423, reason: 'released-by-admin' }, undefined);

function setup(initialLock: Lock) {
  const store = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  store.dispatch(setAuthenticatedUser({
    userId: 'b', userName: 'User B', email: 'b@e.com', role: 'TenantAdmin', tenantId: 't', tenantName: 'A', permissions: ['Review.Read', 'Review.Work', 'Review.ForceUnlock'],
  }));
  store.dispatch(reviewSessionActions.sessionStarted({ reviewId: 'r1', rowVersion: 'rv1' }));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(qc, 'invalidateQueries');
  const latest = {} as { lock: ReturnType<typeof useReviewLock>; draft: DraftEditor; outcome: ReturnType<typeof useReviewOutcome> };
  function Probe({ lock }: { lock: Lock }) {
    latest.draft = useReviewDraftEditor('r1');
    latest.outcome = useReviewOutcome('r1');
    latest.lock = useReviewLock({ reviewId: 'r1', reviewStatus: 'InReview', canWork: true, initialLock: lock });
    return null;
  }
  const ui = (lock: Lock) => <Provider store={store}><QueryClientProvider client={qc}><Probe lock={lock} /></QueryClientProvider></Provider>;
  const view = render(ui(initialLock));
  return { latest, store, invalidate, update: (lock: Lock) => view.rerender(ui(lock)) };
}
const flush = async (ms = 0) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const WORKSPACE = { queryKey: ['reviews', 'r1', 'workspace'] };

/** User B opens the review and owns it, as after "Release & Take Over". */
async function owning() {
  const s = setup(null);
  await flush();
  s.update(heldByMe());
  await flush();
  expect(s.latest.lock.isEditable).toBe(true);
  api.acquireReviewLock.mockClear();
  api.heartbeatReviewLock.mockClear();
  s.invalidate.mockClear();
  return s;
}

describe('review lock taken over by another administrator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.values(api).forEach((f) => f.mockReset());
    api.acquireReviewLock.mockResolvedValue({ data: { reviewId: 'r1', lockedBy: 'b', lockedByName: 'User B', acquiredAt: new Date().toISOString(), expiresAt: expiresAt(), reviewStatus: 'InReview', sessionId: 's2', lockGeneration: 2 } });
    api.heartbeatReviewLock.mockResolvedValue({ data: { expiresAt: expiresAt() } });
    api.releaseReviewLock.mockResolvedValue({});
  });
  afterEach(() => vi.useRealTimers());

  it('the owner reloads the workspace every 5 s, so a take-over is seen before the 30 s heartbeat', async () => {
    const { invalidate } = await owning();
    await flush(5_000);
    expect(invalidate).toHaveBeenCalledWith(WORKSPACE);
    expect(api.heartbeatReviewLock).not.toHaveBeenCalled();
  });

  it('turns read-only at once when the workspace names another holder, and says who it is', async () => {
    const { latest, update } = await owning();
    api.heartbeatReviewLock.mockRejectedValue(takenByA());
    update(heldByA());
    await flush();
    expect(latest.lock.isEditable).toBe(false);
    expect(latest.draft.canEdit).toBe(false);
    expect(latest.outcome.canAct).toBe(false);
    expect(latest.lock.lock).toBeNull();
    expect(latest.lock.banner).toMatchObject({ mode: 'read-only', cause: 'other-owner', holderName: 'User A' });
  });

  it('a workspace answer older than our own lock does not end the session', async () => {
    const { latest, update } = await owning();
    update(heldByA());
    await flush();
    expect(api.heartbeatReviewLock).toHaveBeenCalledTimes(1);
    expect(latest.lock.isEditable).toBe(true);
  });

  it('does not take the lock back after an administrator released it; Re-open does', async () => {
    const { latest, update } = await owning();
    api.heartbeatReviewLock.mockRejectedValue(released());
    update(null);
    await flush();
    update(heldByA());
    await flush();
    update(null);
    await flush(10_000);
    expect(latest.lock.isEditable).toBe(false);
    expect(api.acquireReviewLock).not.toHaveBeenCalled();
    act(() => latest.lock.reacquire());
    await flush();
    expect(latest.lock.isEditable).toBe(true);
  });

  it.each([
    ['423', takenByA()],
    ['409', new ReviewApiError(409, { type: 't', title: 'Conflict', status: 409 }, undefined)],
  ])('a save refused with %s reloads the workspace and keeps the edits', async (status, error) => {
    const { latest, invalidate } = await owning();
    act(() => latest.draft.setFieldValue('f1', 'Total', '10'));
    api.saveReviewDraft.mockRejectedValue(error);
    let result: DraftSaveOutcome | null = null;
    await act(async () => { result = await latest.draft.save(); });
    expect(invalidate).toHaveBeenCalledWith(WORKSPACE);
    expect(latest.draft.draftValues).toEqual({ f1: '10' });
    if (status === '423') {
      expect(result).toMatchObject({ kind: 'lock-lost', reason: 'held-by-other', lockedByName: 'User A' });
      expect(latest.draft.canEdit).toBe(false);
    }
  });

  it('an approval refused because another reviewer holds the lock drops the lock and names them', async () => {
    const { latest, store } = await owning();
    api.approveReview.mockRejectedValue(takenByA());
    let result: unknown;
    await act(async () => { result = await latest.outcome.submitApprove({ rowVersion: 'rv1', modifiedFields: [] }); });
    expect(result).toMatchObject({ kind: 'lock-lost', reason: 'held-by-other', lockedByName: 'User A' });
    expect(store.getState().reviewSession.lock).toBeNull();
    expect(latest.outcome.canAct).toBe(false);
  });
});
