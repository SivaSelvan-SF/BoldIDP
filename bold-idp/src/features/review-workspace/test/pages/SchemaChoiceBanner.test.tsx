// 0001 (R5 F2): two schemas fit almost equally well, so the reviewer picks one before the review can be approved.
import { setupServer } from 'msw/node';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { ReviewOutcomeNotice } from '../../components/ReviewOutcomeNotice';

vi.mock('@syncfusion/ej2-react-dropdowns', async () => (await import('@/test/utils/syncfusionDropDownMock')).dropDownsModule);

const server = setupServer(...reviewApiHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'bypass' });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).createObjectURL ??= () => 'blob:mock';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).Worker ??= class { postMessage() {} terminate() {} addEventListener() {} removeEventListener() {} };
});
afterEach(() => { server.resetHandlers(); cleanup(); vi.restoreAllMocks(); });
afterAll(() => server.close());

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;
const me = 'u1000000-0000-0000-0000-000000000001';
const candidates = [
  { schemaName: 'Plan A', documentType: 'Plan', builtIn: false, score: 90, current: true },
  { schemaName: 'Plan B', documentType: 'Plan', builtIn: false, score: 85.4, current: false },
];
let choice: { reason: string; mustPick: boolean; candidates: typeof candidates } | null;
let picked: Record<string, unknown>[];

beforeEach(() => {
  choice = { reason: 'PersonPicks', mustPick: true, candidates };
  picked = [];
  server.use(
    http.get(reviewApiUrl.workspace(':reviewId'), () => HttpResponse.json({
      ...reviewWorkspaceResponseFixture,
      fields: reviewWorkspaceResponseFixture.fields.map((f) => ({ ...f, validationStatus: 'Validated' })),
      schemaChoice: choice,
    }, { headers: { ETag: '"AAAAAgAH6TU="' } })),
    http.post(reviewApiUrl.lock(':reviewId'), () => HttpResponse.json({
      reviewId, lockedBy: me, lockedByName: 'Reviewer One', acquiredAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    })),
    http.post(reviewApiUrl.schema(':reviewId'), async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      picked.push(body);
      choice = { reason: 'PickedByPerson', mustPick: false, candidates };
      return HttpResponse.json({ reviewId, documentId: 'd1', schemaName: body.schemaName, reprocessing: body.schemaName !== 'Plan A' });
    }),
  );
});

function Queue() {
  const loc = useLocation();
  return <div><span data-testid="queue-url">{loc.pathname}</span><ReviewOutcomeNotice /></div>;
}

async function renderWorkspace(permissions = ['Review.Read', 'Review.Work']) {
  const store = configureStore({ reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer } });
  store.dispatch(setAuthenticatedUser({ userId: me, userName: 'Reviewer One', email: 'r@e.com', role: 'Reviewer', tenantId: 't1', tenantName: 'Acme', permissions }));
  const mod = await import('../../pages/EnterpriseReviewWorkspacePage');
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <Provider store={store}>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/reviews/${reviewId}/workspace`]}>
          <Routes>
            <Route path="/reviews/:reviewId/workspace" element={<mod.EnterpriseReviewWorkspacePage />} />
            <Route path="/reviews/queue" element={<Queue />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

const pick = (name: string) => screen.findByRole('button', { name: `Use ${name}` }, { timeout: 3000 });
const approve = () => screen.getByRole('button', { name: 'Approve' });

describe('Schema choice in the review workspace', () => {
  it('keeps Approve off until the reviewer picks a schema', async () => {
    await renderWorkspace();
    const user = userEvent.setup();
    const use = await pick('Plan A');
    await waitFor(() => expect(use).toBeEnabled(), { timeout: 3000 });
    expect(screen.getByText(/90%/)).toBeInTheDocument();
    expect(screen.getByText(/85%/)).toBeInTheDocument();
    expect(approve()).toBeDisabled();
    expect(screen.getAllByText(/Pick the schema/).length).toBeGreaterThan(0);

    await user.click(use);

    await waitFor(() => expect(approve()).toBeEnabled(), { timeout: 3000 });
    expect(picked).toEqual([expect.objectContaining({ schemaName: 'Plan A', rowVersion: 'AAAAAgAH6TU=' })]);
    expect(screen.queryByRole('button', { name: 'Use Plan A' })).toBeNull();
  });

  it('returns to the queue after another schema is picked', async () => {
    await renderWorkspace();
    const user = userEvent.setup();
    const use = await pick('Plan B');
    await waitFor(() => expect(use).toBeEnabled(), { timeout: 3000 });
    await user.click(use);
    await waitFor(() => expect(screen.getByTestId('queue-url')).toHaveTextContent('/reviews/queue'));
    expect(await screen.findByRole('status')).toHaveTextContent('Plan B');
  });

  it('shows why a user schema was preferred without blocking Approve', async () => {
    choice = { reason: 'CloseToBuiltIn', mustPick: false, candidates };
    await renderWorkspace();
    await pick('Plan B');
    await waitFor(() => expect(approve()).toBeEnabled(), { timeout: 3000 });
  });

  it('shows nothing when the schema is clear', async () => {
    choice = null;
    await renderWorkspace();
    await waitFor(() => expect(approve()).toBeEnabled(), { timeout: 3000 });
    expect(screen.queryByRole('region', { name: 'Schema choice' })).toBeNull();
  });
});
