// BUG-0024 (AB#572014): opening a review must take the lock exactly once (React StrictMode re-runs effects) and
// leaving while the lock request is still in flight must release the lock that request creates, so the same
// reviewer can reopen the document without a "held by <self>" read-only notice.
import { StrictMode } from 'react';
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { ReviewApiError } from '../../api/reviewHttpClient';
import { useReviewLock } from '../../hooks/useReviewLock';
import { ReviewLockBanner } from '../../components/ReviewLockBanner';

const api = vi.hoisted(() => ({
  acquireReviewLock: vi.fn(),
  heartbeatReviewLock: vi.fn(),
  releaseReviewLock: vi.fn(),
  releaseReviewLockKeepalive: vi.fn(),
}));
vi.mock('../../api/reviewApi', () => api);

const lockResponse = {
  data: {
    reviewId: 'r1', lockedBy: 'u1', lockedByName: 'John', acquiredAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 90_000).toISOString(), reviewStatus: 'InReview', sessionId: 's1', lockGeneration: 1,
  },
};

function mount(strict: boolean) {
  const store = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  store.dispatch(setAuthenticatedUser({
    userId: 'u1', userName: 'John', email: 'j@e.com', role: 'Reviewer', tenantId: 't', tenantName: 'A', permissions: ['Review.Read', 'Review.Work'],
  }));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const latest: { current?: ReturnType<typeof useReviewLock> } = {};
  function Probe() {
    latest.current = useReviewLock({ reviewId: 'r1', reviewStatus: 'NeedsReview', canWork: true, initialLock: null });
    return <ReviewLockBanner banner={latest.current.banner} />;
  }
  const tree = <Provider store={store}><QueryClientProvider client={qc}><Probe /></QueryClientProvider></Provider>;
  const view = render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  return { store, latest, view };
}

const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };

describe('useReviewLock reopen by the same reviewer (BUG-0024)', () => {
  beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    api.acquireReviewLock.mockResolvedValue(lockResponse);
    api.releaseReviewLock.mockResolvedValue({});
    api.heartbeatReviewLock.mockResolvedValue({ data: { expiresAt: lockResponse.data.expiresAt } });
  });

  it('acquires the lock once under StrictMode and stays editable with no self-lock notice', async () => {
    // A second newSession request from the same user is what the server refuses as "held-by-other".
    api.acquireReviewLock
      .mockResolvedValueOnce(lockResponse)
      .mockRejectedValue(new ReviewApiError(423, { type: 't', title: 'Locked', status: 423, reason: 'held-by-other', lockedByName: 'John' }, undefined));
    const { latest } = mount(true);
    await flush();
    expect(api.acquireReviewLock).toHaveBeenCalledTimes(1);
    expect(latest.current?.isEditable).toBe(true);
    expect(screen.queryByText('Document Under Review')).toBeNull();
  });

  it('releases the lock when the reviewer leaves before the lock request returns', async () => {
    let resolveLock: (v: typeof lockResponse) => void = () => undefined;
    api.acquireReviewLock.mockReturnValue(new Promise((r) => { resolveLock = r; }));
    const { view } = mount(false);
    await flush();
    view.unmount();
    await act(async () => { resolveLock(lockResponse); await Promise.resolve(); await Promise.resolve(); });
    expect(api.releaseReviewLock).toHaveBeenCalledWith('r1', { sessionId: 's1', reason: 'exit' });
  });

  it('refreshes the Documents and Review lists only after the exit unlock has finished', async () => {
    const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    let finishUnlock: () => void = () => undefined;
    api.releaseReviewLock.mockReturnValue(new Promise<void>((r) => { finishUnlock = r; }));
    const { view, store } = mount(false);
    await flush();
    expect(store.getState().reviewSession.lock?.sessionId).toBe('s1');
    invalidate.mockClear();
    view.unmount();
    expect(api.releaseReviewLock).toHaveBeenCalledWith('r1', { sessionId: 's1', reason: 'exit' });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['documents'] });
    await act(async () => { finishUnlock(); await Promise.resolve(); await Promise.resolve(); });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['documents'] });
    invalidate.mockRestore();
  });

  it('another reviewer holding the lock still gets read-only with the holder named once', async () => {
    api.acquireReviewLock.mockRejectedValue(new ReviewApiError(423, { type: 't', title: 'Locked', status: 423, reason: 'held-by-other', lockedByName: 'Sam Lee' }, undefined));
    const { latest } = mount(true);
    await flush();
    expect(latest.current?.isEditable).toBe(false);
    expect(screen.getAllByText('Document Under Review')).toHaveLength(1);
    expect(screen.getByRole('alert').textContent).toContain('Sam Lee');
  });
});
