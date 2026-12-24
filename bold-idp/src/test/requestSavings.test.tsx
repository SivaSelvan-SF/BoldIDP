// Guards against request duplication: each test counts what is sent to the server for one user action.
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/apiClient', async (original) => ({ ...(await original<object>()), requestJson: vi.fn() }));
vi.mock('@/features/review-workspace/api/reviewApi', () => ({ getReviewQueue: vi.fn() }));
vi.mock('@/features/schema-management/api/schemaArtifactApi', () => ({ getReprocessing: vi.fn() }));

import { getReviewQueue } from '@/features/review-workspace/api/reviewApi';
import { refreshAfterReviewOutcome } from '@/features/review-workspace/hooks/reviewCompletion';
import { assignedToMeQuery } from '@/features/review-workspace/queries/assignedToMe.queries';
import { getReprocessing } from '@/features/schema-management/api/schemaArtifactApi';
import { useReprocessingDocuments } from '@/features/schema-management/workspace/components/ReprocessingStatus';
import { useDocumentRepositoryInboxQuery, type RepositoryInboxQueryState } from '@/modules/document-repository/documentRepository.queries';
import { requestJson } from '@/services/apiClient';

const row = (id: string, status: string, reviewStatus: string | null) => ({ documentId: id, displayFileName: `${id}.pdf`, documentType: 'Invoice', documentStatus: status, reviewStatus, source: 'web', uploadedBy: 'A', receivedAt: '2026-10-15T08:00:00Z' });
const query: RepositoryInboxQueryState = { page: 1, pageSize: 10, searchText: '', status: 'All', sortBy: 'receivedAtDesc', source: 'All', documentType: 'All', confidenceBand: 'All', assignedReviewer: 'All' };

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

beforeEach(() => { vi.mocked(requestJson).mockReset(); vi.mocked(getReviewQueue).mockReset(); vi.mocked(getReprocessing).mockReset(); });

describe('Documents list', () => {
  it('loads once, without a review queue lookup, and applies tab, page and search changes without a request', async () => {
    vi.mocked(requestJson).mockResolvedValue({ data: { items: [row('A', 'ReviewRequired', 'InReview'), row('B', 'ReviewRequired', 'NeedsReview'), row('C', 'Completed', null)] } });
    const { wrapper } = setup();
    const view = renderHook((state: RepositoryInboxQueryState) => useDocumentRepositoryInboxQuery(state), { wrapper, initialProps: query });
    await waitFor(() => expect(view.result.current.data?.items).toHaveLength(3));
    expect(view.result.current.data?.metrics).toMatchObject({ inReviewDocuments: 1, needsReviewDocuments: 1, completedDocuments: 1 });

    const ids = () => view.result.current.data?.items.map((item) => item.documentId);
    view.rerender({ ...query, status: 'InReview' });
    expect(ids()).toEqual(['A']);
    view.rerender({ ...query, searchText: 'c.pdf' });
    expect(ids()).toEqual(['C']);
    view.rerender({ ...query, pageSize: 2, page: 2 });
    expect(ids()).toHaveLength(1);

    await act(async () => { await Promise.resolve(); });
    expect(requestJson).toHaveBeenCalledTimes(1);
    expect(getReviewQueue).not.toHaveBeenCalled();
  });
});

describe('assigned to me', () => {
  const answer = (items: Array<{ reviewId: string; reviewStatus: string }>, totalCount: number) => vi.mocked(getReviewQueue).mockResolvedValue({ data: { items, totalCount } } as never);

  it('counts In Review from the list when the list is complete', async () => {
    answer([{ reviewId: 'R1', reviewStatus: 'InReview' }, { reviewId: 'R2', reviewStatus: 'NeedsReview' }], 2);
    expect(await assignedToMeQuery.queryFn({})).toEqual({ ids: ['R1', 'R2'], total: 2, inReview: 1 });
  });

  it('leaves the In Review count to the server when there are more reviews than the list holds', async () => {
    answer([{ reviewId: 'R1', reviewStatus: 'InReview' }], 51);
    expect(await assignedToMeQuery.queryFn({})).toMatchObject({ total: 51, inReview: null });
  });
});

describe('after approve or reject', () => {
  it('reloads each query once', async () => {
    const { client, wrapper } = setup();
    const load = { workspace: vi.fn(async () => 1), stats: vi.fn(async () => 1), queue: vi.fn(async () => 1) };
    const { useQuery } = await import('@tanstack/react-query');
    renderHook(() => [
      useQuery({ queryKey: ['reviews', 'R1', 'workspace'], queryFn: load.workspace }),
      useQuery({ queryKey: ['reviews', 'stats'], queryFn: load.stats }),
      useQuery({ queryKey: ['reviewQueue', 'count'], queryFn: load.queue }),
    ].map((result) => result.data), { wrapper });
    await waitFor(() => expect(load.queue).toHaveBeenCalledTimes(1));
    await act(async () => { await refreshAfterReviewOutcome(client, 'R1'); });
    for (const fn of Object.values(load)) expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe('reprocessing poll', () => {
  let visibility: DocumentVisibilityState = 'visible';
  beforeEach(() => { visibility = 'visible'; vi.useFakeTimers(); vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  it('does not poll in a hidden tab and asks again on return', async () => {
    vi.mocked(getReprocessing).mockResolvedValue([]);
    renderHook(() => useReprocessingDocuments());
    await pass(0);
    visibility = 'hidden';
    vi.mocked(getReprocessing).mockClear();
    await pass(60_000);
    expect(getReprocessing).not.toHaveBeenCalled();
    visibility = 'visible';
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await pass(0);
    expect(getReprocessing).toHaveBeenCalledTimes(1);
  });
});
