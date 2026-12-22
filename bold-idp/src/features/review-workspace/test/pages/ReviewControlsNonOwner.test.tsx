// TASK-0005 step 16 / TC-004: every editor and action control is disabled when the user does not own an active lock.
import { setupServer } from 'msw/node';
import { render, screen, waitFor } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { ExtractionReviewPanel, type ReviewFieldCard } from '../../components/ExtractionReviewPanel';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).createObjectURL ??= () => 'blob:mock';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).revokeObjectURL ??= () => undefined;
  if (typeof globalThis.Worker === 'undefined') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).Worker = class { postMessage() {} terminate() {} addEventListener() {} removeEventListener() {} onmessage = null; onerror = null; };
  }
});
afterAll(() => server.close());

describe('non-owner page controls (TC-004)', () => {
  it('disables Save Draft, Approve and Reject and makes every field input read-only when the lock is held by someone else', async () => {
    server.use(http.post(reviewApiUrl.lock(':reviewId'), () => HttpResponse.json(
      { title: 'Locked', status: 423, code: 'REVIEW_LOCKED' }, { status: 423, headers: { 'Content-Type': 'application/problem+json' } },
    )));
    const s = configureStore({ reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer } });
    s.dispatch(setAuthenticatedUser({ userId: 'u1', userName: 'R', email: 'r@e.com', role: 'Reviewer', tenantId: 't1', tenantName: 'Acme', permissions: ['Review.Read', 'Review.Work'] }));
    const mod = await import('../../pages/EnterpriseReviewWorkspacePage');
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <Provider store={s}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[`/reviews/${reviewWorkspaceResponseFixture.review.reviewId}/workspace`]}>
            <Routes><Route path="/reviews/:reviewId/workspace" element={<mod.EnterpriseReviewWorkspacePage />} /></Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );
    await screen.findByText('InvoiceNumber');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save Draft' })).toBeDisabled();
      expect(screen.getByRole('button', { name: /^Approve/ })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();
    });
    screen.getAllByRole('textbox').filter((el) => el.closest('.extraction-card')).forEach((el) => expect(el).toHaveAttribute('readonly'));
  });
});

describe('ExtractionReviewPanel when not editable', () => {
  const card: ReviewFieldCard = {
    fieldId: 'f1', fieldName: 'Subtotal', fieldValue: '1', confidencePct: 30, pageNumber: 1,
    validationStatusLabel: 'Needs Review', reviewStatus: 'NeedsReview', reviewReason: null,
    isDirty: false, originalValue: '1', hasLocation: false, locationMetadata: null,
  };
  it('renders inputs read-only and offers no Validate / Edit actions', () => {
    render(<ExtractionReviewPanel fields={[card]} editable={false} saving={false} onSelect={() => {}} onChange={() => {}} onValidate={() => {}} />);
    expect(screen.getByLabelText('Subtotal value')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Validate Subtotal' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit Subtotal' })).toBeNull();
  });
});
