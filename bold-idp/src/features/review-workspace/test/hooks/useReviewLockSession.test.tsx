// TASK-0005 Phase 1: heartbeat, activity/inactivity, failure recovery, 423 mapping, pagehide release.
import { act, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
    reviewId: 'r1', lockedBy: 'u1', lockedByName: 'Rita', acquiredAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 90_000).toISOString(), reviewStatus: 'InReview',
    sessionId: 's1', lockGeneration: 3,
  },
};

function setup(initialLock: Parameters<typeof useReviewLock>[0]['initialLock'] = null) {
  const store = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  store.dispatch(setAuthenticatedUser({
    userId: 'u1', userName: 'R', email: 'r@e.com', role: 'Reviewer', tenantId: 't', tenantName: 'A', permissions: ['Review.Read', 'Review.Work'],
  }));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const latest: { current?: ReturnType<typeof useReviewLock> } = {};
  function Probe() {
    latest.current = useReviewLock({ reviewId: 'r1', reviewStatus: 'NeedsReview', canWork: true, initialLock });
    return <ReviewLockBanner banner={latest.current.banner} onReopen={latest.current.reacquire} hasUnsavedEdits />;
  }
  render(<Provider store={store}><QueryClientProvider client={qc}><Probe /></QueryClientProvider></Provider>);
  return { store, latest };
}

const flush = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

describe('useReviewLock session (TASK-0005)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.values(api).forEach((f) => f.mockReset());
    api.acquireReviewLock.mockResolvedValue(lockResponse);
    api.heartbeatReviewLock.mockResolvedValue({ data: { expiresAt: new Date(Date.now() + 90_000).toISOString() } });
    api.releaseReviewLock.mockResolvedValue({});
  });
  afterEach(() => vi.useRealTimers());

  it('acquires with a new session and heartbeats every 30 s with userActive from input', async () => {
    const { store } = setup();
    await flush(0);
    expect(api.acquireReviewLock).toHaveBeenCalledWith('r1', undefined, { newSession: true });
    expect(store.getState().reviewSession.lock?.sessionId).toBe('s1');

    await flush(30_000);
    expect(api.heartbeatReviewLock).toHaveBeenCalledTimes(1);
    expect(api.heartbeatReviewLock.mock.calls[0][1]).toEqual({ sessionId: 's1', lockGeneration: 3, userActive: true });

    await flush(30_000); // no input since the last beat
    expect(api.heartbeatReviewLock.mock.calls[1][1].userActive).toBe(false);

    fireEvent.keyDown(document.body);
    await flush(30_000);
    expect(api.heartbeatReviewLock.mock.calls[2][1].userActive).toBe(true);
  });

  it('shows the inactivity dialog state at 15 min and Continue Reviewing sends userActive=true', async () => {
    const { latest } = setup();
    await flush(0);
    await flush(15 * 60_000 + 1000);
    expect(latest.current?.inactivitySecondsLeft).toBeGreaterThan(0);
    expect(latest.current?.inactivitySecondsLeft).toBeLessThanOrEqual(300);
    api.heartbeatReviewLock.mockClear();
    act(() => latest.current?.continueReviewing());
    await flush(0);
    expect(api.heartbeatReviewLock.mock.calls[0][1].userActive).toBe(true);
    expect(latest.current?.inactivitySecondsLeft).toBeNull();
  });

  it('releases the lock and ends the session at 20 min of inactivity', async () => {
    const { store } = setup();
    await flush(0);
    await flush(20 * 60_000 + 2000);
    expect(store.getState().reviewSession.lock).toBeNull();
    expect(store.getState().reviewSession.readOnlyCause).toBe('inactive');
  });

  it('a failed heartbeat disables editing, retries after 5 s and resumes only once the server confirms', async () => {
    const { store } = setup();
    await flush(0);
    api.heartbeatReviewLock.mockRejectedValueOnce(new TypeError('network'));
    await flush(30_000);
    expect(store.getState().reviewSession.readOnlyCause).toBe('connection-lost');
    expect(store.getState().reviewSession.status).toBe('viewing');
    await flush(5_000);
    expect(api.heartbeatReviewLock).toHaveBeenCalledTimes(2);
    expect(store.getState().reviewSession.readOnlyCause).toBeUndefined();
    expect(store.getState().reviewSession.status).toBe('locked');
  });

  it('stops heartbeating on 423 and maps the reason', async () => {
    const { store } = setup();
    await flush(0);
    api.heartbeatReviewLock.mockRejectedValue(new ReviewApiError(423, { type: 't', title: 'Locked', status: 423, reason: 'session-replaced' }, undefined));
    await flush(30_000);
    expect(store.getState().reviewSession.readOnlyCause).toBe('session-replaced');
    expect(store.getState().reviewSession.lock).toBeNull();
    await flush(120_000);
    expect(api.heartbeatReviewLock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert').textContent).toContain('another tab');
    expect(screen.getByText('Re-open')).toBeInTheDocument();
    expect(screen.getByRole('alert').textContent).toContain('cannot be saved without a new lock');
  });

  it('second tab (423 held-by-other) is read-only and the banner names the holder', async () => {
    api.acquireReviewLock.mockRejectedValue(new ReviewApiError(423, { type: 't', title: 'Locked', status: 423, reason: 'held-by-other', lockedByName: 'Sam Lee' }, undefined));
    const { store } = setup();
    await flush(0);
    expect(store.getState().reviewSession.lock).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('This document is currently being reviewed by Sam Lee. You can view the document in read-only mode. Editing is unavailable until the current review session ends.');
  });

  it('pagehide sends a keepalive unlock with reason pageClose', async () => {
    setup();
    await flush(0);
    window.dispatchEvent(new Event('pagehide'));
    expect(api.releaseReviewLockKeepalive).toHaveBeenCalledWith('r1', 's1', 'pageClose');
  });
});
