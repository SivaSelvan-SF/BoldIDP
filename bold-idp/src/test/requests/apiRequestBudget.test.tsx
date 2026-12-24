// API request budget: counts the requests the app's shared pollers send over 5 minutes of virtual time,
// so duplicate refreshes (two timers fetching the same data) are caught. Real hooks, mocked transport.
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const calls: Record<string, number> = {};
const hit = (name: string) => { calls[name] = (calls[name] ?? 0) + 1; };
let repoStatus = 'ReviewRequired';
let reprocessingList: Array<{ documentId: string }> = [];

vi.mock('@/features/review-workspace/api/reviewApi', async (orig) => ({
  ...(await orig<object>()),
  getReviewQueue: vi.fn(async (q: { status?: string[]; assignedTo?: string }) => { hit(`reviewQueue:${(q.status ?? []).join('+')}${q.assignedTo ? ':me' : ''}`); return { data: { totalCount: 1, items: [] } }; }),
  getReviewStats: vi.fn(async () => { hit('reviews/stats'); return { data: { byStatus: {} } }; }),
  releaseReviewLock: vi.fn(async () => undefined),
}));
vi.mock('@/services/monitor.service', async (orig) => ({
  ...(await orig<object>()),
  fetchPipeline: vi.fn(async () => { hit('monitor/pipeline'); return { stages: [] }; }),
  fetchMonitorOverview: vi.fn(async () => { hit('monitor/overview'); return {}; }),
  fetchSchemaHealth: vi.fn(async () => { hit('monitor/schema-health'); return []; }),
}));
vi.mock('@/modules/document-repository/documentRepository.inbox.service', async (orig) => ({
  ...(await orig<object>()),
  fetchRepositorySource: vi.fn(async () => {
    hit('documents/repository');
    return { response: { items: [{ documentId: 'd1', documentStatus: repoStatus, currentStage: 'ClassificationProcessing', reviewStatus: 'None' }] }, inReview: { ids: new Set<string>(), names: new Set<string>() } };
  }),
}));
vi.mock('@/features/schema-management/api/schemaArtifactApi', async (orig) => ({
  ...(await orig<object>()),
  getReprocessing: vi.fn(async () => { hit('schemas/reprocessing'); return reprocessingList; }),
}));

import { store } from '@/store';
import { setAuthenticatedUser } from '@/store/authSlice';
import { Navigation } from '@/shared/components/Navigation';
import { LiveDocumentUpdates } from '@/app/providers/LiveDocumentUpdates';
import { resetLiveDocumentActivity } from '@/services/liveDocumentActivity';
import { usePipeline, useMonitorOverview, useSchemaHealth } from '@/modules/monitoring/useMonitoringQueries';
import { useReviewStatsQuery } from '@/features/review-workspace/queries/reviewStats.queries';
import { useDocumentRepositoryInboxQuery } from '@/modules/document-repository/documentRepository.queries';
import { useReprocessingDocuments } from '@/features/schema-management/workspace/components/ReprocessingStatus';

function DocumentsProbe() {
  useDocumentRepositoryInboxQuery({ page: 1, pageSize: 25, searchText: '', status: 'All', sortBy: 'receivedAtDesc', source: 'All', documentType: 'All', schemaName: 'All', exportStatus: 'All', confidenceBand: 'All', assignedReviewer: 'All' } as never);
  useReprocessingDocuments();
  return null;
}
function MonitorProbe() { usePipeline(); useMonitorOverview(); useSchemaHealth(); return null; }
function ReviewStatsProbe() { useReviewStatsQuery(); return null; }

function mount(page: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false, staleTime: 30_000 } } });
  return render(
    <Provider store={store}>
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <LiveDocumentUpdates />
          <Navigation />
          {page}
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

async function runFor(ms: number) {
  for (let t = 0; t < ms; t += 1000) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
}
const FIVE_MIN = 5 * 60_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
  for (const k of Object.keys(calls)) delete calls[k];
  repoStatus = 'ReviewRequired';
  reprocessingList = [];
  resetLiveDocumentActivity();
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  store.dispatch(setAuthenticatedUser({ userId: 'u1', userName: 'John', email: 'john@x', role: 'TenantAdmin', tenantId: 't1', tenantName: 'T', permissions: ['Review.Read', 'Review.Write', 'Documents.Read', 'Admin'] } as never));
});
afterEach(() => { vi.useRealTimers(); });

async function measure(page: React.ReactNode, setup: () => void = () => undefined) {
  for (const k of Object.keys(calls)) delete calls[k];
  resetLiveDocumentActivity();
  setup();
  const view = mount(page);
  await runFor(FIVE_MIN);
  view.unmount();
  return { ...calls };
}
const hidden = (value: boolean) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (value ? 'hidden' : 'visible') });

// Expected counts over 5 minutes: 1 load + one refresh per 30 s live heartbeat = 11 while idle;
// 1 + one per 5 s = 61 while a document is still being processed (required, unchanged).
describe('API request budget (5 minutes of virtual time)', () => {
  it('an idle page refreshes the navigation badges every 30 s only', async () => {
    const c = await measure(null);
    expect(c['reviewQueue:NeedsReview']).toBe(11);
    expect(c['reviewQueue:InReview:me']).toBe(11);
  }, 60_000);

  it('Documents page with finished documents refreshes every 30 s', async () => {
    const c = await measure(<DocumentsProbe />);
    expect(c['documents/repository']).toBe(11);
  }, 60_000);

  it('keeps the 5 s refresh while a document is still processing (required polling preserved)', async () => {
    const c = await measure(<DocumentsProbe />, () => { repoStatus = 'Processing'; });
    expect(c['documents/repository']).toBe(61);
    expect(c['reviewQueue:NeedsReview']).toBeGreaterThanOrEqual(55);
  }, 60_000);

  it('an Archived document does not keep the whole app on the 5 s refresh (was 56 + 57 per badge)', async () => {
    const c = await measure(<DocumentsProbe />, () => { repoStatus = 'Archived'; });
    expect(c['documents/repository']).toBe(11);
    expect(c['reviewQueue:NeedsReview']).toBeLessThanOrEqual(12);
  }, 60_000);

  it('review statistics and monitoring are loaded once per refresh, not twice', async () => {
    expect((await measure(<ReviewStatsProbe />))['reviews/stats']).toBe(11);
    const m = await measure(<MonitorProbe />);
    expect([m['monitor/pipeline'], m['monitor/overview'], m['monitor/schema-health']]).toEqual([11, 11, 11]);
  }, 60_000);

  it('a hidden tab sends no requests, and showing it again loads the reprocessing list at once (was 20 while hidden)', async () => {
    resetLiveDocumentActivity();
    const view = mount(<DocumentsProbe />);
    await runFor(2000);
    for (const k of Object.keys(calls)) delete calls[k];
    hidden(true);
    await runFor(FIVE_MIN);
    expect(calls).toEqual({});
    hidden(false);
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); await vi.advanceTimersByTimeAsync(50); });
    expect(calls['schemas/reprocessing']).toBe(1);
    expect(calls['documents/repository']).toBe(1);
    view.unmount();
  }, 60_000);
});
