// Hand-off to read-only viewers: popup only after the server-confirmed release, never auto-acquire, 30 s timeout.
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { ReviewApiError } from '../../api/reviewHttpClient';
import { useReviewLock } from '../../hooks/useReviewLock';

const api = vi.hoisted(() => ({
  acquireReviewLock: vi.fn(),
  heartbeatReviewLock: vi.fn(),
  releaseReviewLock: vi.fn(),
  releaseReviewLockKeepalive: vi.fn(),
}));
vi.mock('../../api/reviewApi', () => api);

type Lock = Parameters<typeof useReviewLock>[0]['initialLock'];
const heldByA: Lock = { lockedBy: 'a', lockedByName: 'User A', acquiredAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 3_600_000).toISOString(), isOwnedByCaller: false };
const heldByB: Lock = { ...heldByA, lockedBy: 'b', lockedByName: 'User B' };

function setup(initialLock: Lock) {
  const store = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  store.dispatch(setAuthenticatedUser({
    userId: 'u1', userName: 'R', email: 'r@e.com', role: 'Reviewer', tenantId: 't', tenantName: 'A', permissions: ['Review.Read', 'Review.Work'],
  }));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const latest: { current?: ReturnType<typeof useReviewLock> } = {};
  function Probe({ lock }: { lock: Lock }) {
    latest.current = useReviewLock({ reviewId: 'r1', reviewStatus: 'NeedsReview', canWork: true, initialLock: lock });
    return null;
  }
  const ui = (lock: Lock) => <Provider store={store}><QueryClientProvider client={qc}><Probe lock={lock} /></QueryClientProvider></Provider>;
  const view = render(ui(initialLock));
  return { latest, update: (lock: Lock) => view.rerender(ui(lock)), store, view, ui };
}
const flush = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

describe('review lock hand-off to read-only viewers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.values(api).forEach((f) => f.mockReset());
    api.acquireReviewLock.mockResolvedValue({ data: { reviewId: 'r1', lockedBy: 'u1', lockedByName: 'Me', acquiredAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 90_000).toISOString(), reviewStatus: 'InReview', sessionId: 's1', lockGeneration: 2 } });
    api.releaseReviewLock.mockResolvedValue({});
    api.heartbeatReviewLock.mockResolvedValue({ data: { expiresAt: new Date(Date.now() + 90_000).toISOString() } });
  });
  afterEach(() => vi.useRealTimers());

  it('offers the hand-off when the lock is released and does not acquire on its own', async () => {
    const { latest, update } = setup(heldByA);
    await flush(0);
    expect(latest.current?.handoffOpen).toBe(false);
    update(null);
    await flush(0);
    expect(latest.current?.handoffOpen).toBe(true);
    expect(api.acquireReviewLock).not.toHaveBeenCalled();
  });

  it('Yes acquires the lock; No keeps read-only without acquiring', async () => {
    const { latest, update } = setup(heldByA);
    await flush(0);
    update(null);
    await flush(0);
    act(() => latest.current?.declineHandoff());
    expect(latest.current?.handoffOpen).toBe(false);
    expect(api.acquireReviewLock).not.toHaveBeenCalled();
    act(() => latest.current?.acceptHandoff());
    await flush(0);
    expect(api.acquireReviewLock).toHaveBeenCalledTimes(1);
  });

  it('an unanswered popup closes after 30 s without acquiring', async () => {
    const { latest, update } = setup(heldByA);
    await flush(0);
    update(null);
    await flush(0);
    await flush(30_000);
    expect(latest.current?.handoffOpen).toBe(false);
    expect(api.acquireReviewLock).not.toHaveBeenCalled();
  });

  it('closes the popup and announces the new reviewer when someone else wins; a losing Yes stays read-only', async () => {
    const { latest, update } = setup(heldByA);
    await flush(0);
    update(null);
    await flush(0);
    expect(latest.current?.handoffOpen).toBe(true);
    update(heldByB);
    await flush(0);
    expect(latest.current?.handoffOpen).toBe(false);
    expect(latest.current?.handoffNotice).toBe('User B is now reviewing this document.');

    api.acquireReviewLock.mockRejectedValueOnce(new ReviewApiError(423, { lockedByName: 'User B', reason: 'held-by-other' } as never, undefined));
    update(null);
    await flush(0);
    act(() => latest.current?.acceptHandoff());
    await flush(0);
    expect(latest.current?.banner).toMatchObject({ mode: 'conflict', lockedByName: 'User B' });
  });

  it('an administrator who released the lock gets no hand-off popup, with or without taking over', async () => {
    const plain = setup(heldByA);
    await flush(0);
    act(() => plain.latest.current?.afterAdminRelease(false));
    plain.update(null);
    await flush(0);
    expect(plain.latest.current?.handoffOpen).toBe(false);
    expect(api.acquireReviewLock).not.toHaveBeenCalled();

    const take = setup(heldByA);
    await flush(0);
    act(() => take.latest.current?.afterAdminRelease(true));
    await flush(0);
    take.update(null);
    await flush(0);
    expect(take.latest.current?.handoffOpen).toBe(false);
    expect(api.acquireReviewLock).toHaveBeenCalledTimes(1);
  });

  it('reopening a review after leaving it takes a fresh lock instead of reusing the released session', async () => {
    const s = setup(null);
    await flush(0);
    await flush(0);
    expect(api.acquireReviewLock).toHaveBeenCalledTimes(1);
    expect(s.store.getState().reviewSession.lock?.sessionId).toBe('s1');
    s.view.unmount();
    expect(s.store.getState().reviewSession.lock).toBeNull();
    api.acquireReviewLock.mockClear();
    render(s.ui(null));
    await flush(0);
    expect(api.acquireReviewLock).toHaveBeenCalledTimes(1);
  });

  it('opening a document nobody holds still acquires immediately', async () => {
    setup(null);
    await flush(0);
    expect(api.acquireReviewLock).toHaveBeenCalledTimes(1);
  });
});
