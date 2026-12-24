// BUG-0024 (AB#572014): the review workspace as `npm run dev` runs it (React StrictMode) against a fake server that
// keeps the lock and the review status like the real one: a new-session request while another session holds the
// lock is refused 423 held-by-other (even for the same user), and an unlock with the holder's session puts the
// review back to Needs Review.
import { StrictMode } from 'react';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { EnterpriseReviewWorkspacePage } from '../../pages/EnterpriseReviewWorkspacePage';

const REVIEW_ID = reviewWorkspaceResponseFixture.review.reviewId;
const JOHN = { id: 'u1', name: 'John' };
const SAM = { id: 'u2', name: 'Sam Lee' };

type ServerLock = { lockedBy: string; lockedByName: string; sessionId: string; generation: number; acquiredAt: string; expiresAt: string };
const fake = {
  status: 'NeedsReview' as 'NeedsReview' | 'InReview',
  lock: null as ServerLock | null,
  generation: 0,
  lockRequests: 0,
  unlocks: [] as Array<{ sessionId?: string; reason?: string }>,
};

const problem = (body: Record<string, unknown>, status: number) =>
  HttpResponse.json(body, { status, headers: { 'Content-Type': 'application/problem+json' } });

const server = setupServer(
  http.get(reviewApiUrl.workspace(':reviewId'), () => {
    const l = fake.lock;
    const review = {
      ...reviewWorkspaceResponseFixture.review,
      reviewStatus: fake.status,
      rowVersion: `rv-${fake.generation}-${fake.status}`,
      lock: l ? { lockedBy: l.lockedBy, lockedByName: l.lockedByName, acquiredAt: l.acquiredAt, expiresAt: l.expiresAt, isOwnedByCaller: l.lockedBy === JOHN.id } : null,
    };
    return HttpResponse.json({ ...reviewWorkspaceResponseFixture, review, rowVersion: review.rowVersion }, { headers: { ETag: `"${review.rowVersion}"` } });
  }),
  http.post(reviewApiUrl.lock(':reviewId'), async ({ request }) => {
    fake.lockRequests += 1;
    const body = (await request.json().catch(() => ({}))) as { sessionId?: string };
    if (fake.lock && body.sessionId !== fake.lock.sessionId) {
      return problem({ type: 't', title: 'Locked', status: 423, reason: 'held-by-other', lockedBy: fake.lock.lockedBy, lockedByName: fake.lock.lockedByName, expiresAt: fake.lock.expiresAt }, 423);
    }
    if (!fake.lock) {
      fake.generation += 1;
      const now = new Date();
      fake.lock = { lockedBy: JOHN.id, lockedByName: JOHN.name, sessionId: `s${fake.generation}`, generation: fake.generation, acquiredAt: now.toISOString(), expiresAt: new Date(now.getTime() + 90_000).toISOString() };
      fake.status = 'InReview';
    }
    const l = fake.lock;
    return HttpResponse.json({ reviewId: REVIEW_ID, ...l, lockGeneration: l.generation, reviewStatus: fake.status, rowVersion: `rv-${fake.generation}-${fake.status}` });
  }),
  http.post(reviewApiUrl.unlock(':reviewId'), async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { sessionId?: string; reason?: string };
    fake.unlocks.push(body);
    if (fake.lock && fake.lock.lockedBy === JOHN.id && (!body.sessionId || body.sessionId === fake.lock.sessionId)) {
      fake.lock = null;
      fake.status = 'NeedsReview';
    }
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(buildUrl('/lock/heartbeat'), () => HttpResponse.json({ expiresAt: new Date(Date.now() + 90_000).toISOString() })),
  ...reviewApiHandlers,
);

function buildUrl(suffix: string) {
  return reviewApiUrl.lock(':reviewId').replace(/\/lock$/, suffix);
}

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'bypass' });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).createObjectURL ??= () => 'blob:mock';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).revokeObjectURL ??= () => undefined;
  if (typeof globalThis.Worker === 'undefined') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).Worker = class { postMessage() {} terminate() {} addEventListener() {} removeEventListener() {} };
  }
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(() => {
  fake.status = 'NeedsReview';
  fake.lock = null;
  fake.generation = 0;
  fake.lockRequests = 0;
  fake.unlocks = [];
});

const nav: { go?: (to: string) => void } = {};
function NavProbe() {
  const navigate = useNavigate();
  nav.go = navigate;
  return null;
}

function renderApp() {
  const store = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  store.dispatch(setAuthenticatedUser({
    userId: JOHN.id, userName: JOHN.name, email: 'john@e.com', role: 'Reviewer', tenantId: 't1', tenantName: 'Acme', permissions: ['Review.Read', 'Review.Work'],
  }));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <StrictMode>
      <Provider store={store}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[`/reviews/${REVIEW_ID}/workspace`]}>
            <NavProbe />
            <Routes>
              <Route path="/reviews/:reviewId/workspace" element={<EnterpriseReviewWorkspacePage />} />
              <Route path="/documents" element={<p>documents page</p>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    </StrictMode>,
  );
  return { store };
}

const ownsLock = (store: ReturnType<typeof renderApp>['store']) => Boolean(store.getState().reviewSession.lock?.isOwnedByCaller);

describe('review lock across leaving and reopening (BUG-0024)', () => {
  it('John opens the document: one lock request, editable, no self-lock notice', async () => {
    const { store } = renderApp();
    await waitFor(() => expect(ownsLock(store)).toBe(true));
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(ownsLock(store)).toBe(true);
    expect(fake.lockRequests).toBe(1);
    expect(screen.queryByText('Document Under Review')).toBeNull();
    expect(screen.getByText('Locked by You')).toBeInTheDocument();
  });

  it('John leaves: his lock is released and the review goes back to Needs Review', async () => {
    const { store } = renderApp();
    await waitFor(() => expect(ownsLock(store)).toBe(true));
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(fake.status).toBe('InReview');
    act(() => nav.go?.('/documents'));
    await screen.findByText('documents page');
    await waitFor(() => expect(fake.status).toBe('NeedsReview'));
    expect(fake.lock).toBeNull();
    expect(fake.unlocks.at(-1)).toEqual({ sessionId: 's1', reason: 'exit' });
  });

  it('John reopens after leaving: editable again, no self-lock notice', async () => {
    const { store } = renderApp();
    await waitFor(() => expect(ownsLock(store)).toBe(true));
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    act(() => nav.go?.('/documents'));
    await screen.findByText('documents page');
    await waitFor(() => expect(fake.status).toBe('NeedsReview'));
    act(() => nav.go?.(`/reviews/${REVIEW_ID}/workspace`));
    await waitFor(() => expect(ownsLock(store)).toBe(true));
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(ownsLock(store)).toBe(true);
    expect(store.getState().reviewSession.lock?.sessionId).toBe('s2');
    expect(screen.queryByText('Document Under Review')).toBeNull();
    expect(fake.status).toBe('InReview');

    // Leaving again still frees the reopened session.
    act(() => nav.go?.('/documents'));
    await screen.findByText('documents page');
    await waitFor(() => expect(fake.status).toBe('NeedsReview'));
    expect(fake.unlocks.at(-1)).toEqual({ sessionId: 's2', reason: 'exit' });
    expect(fake.lockRequests).toBe(2);
  });

  it('another reviewer holds the lock: John is read-only with one notice naming that reviewer', async () => {
    const now = new Date();
    fake.lock = { lockedBy: SAM.id, lockedByName: SAM.name, sessionId: 'sam-1', generation: 1, acquiredAt: now.toISOString(), expiresAt: new Date(now.getTime() + 90_000).toISOString() };
    fake.status = 'InReview';
    const { store } = renderApp();
    await screen.findByText('Document Under Review');
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(ownsLock(store)).toBe(false);
    expect(screen.getAllByText('Document Under Review')).toHaveLength(1);
    expect(screen.getByText(/currently being reviewed by Sam Lee/)).toBeInTheDocument();
    expect(fake.lock?.lockedBy).toBe(SAM.id);
  });
});
