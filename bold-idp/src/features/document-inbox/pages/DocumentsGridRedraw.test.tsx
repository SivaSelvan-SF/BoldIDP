// The Documents grid must not redraw on background refreshes that bring back the same data (it flashes).
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';

const gridRenders = { count: 0 };
const fetches: Record<string, number> = {};
const hit = (k: string) => { fetches[k] = (fetches[k] ?? 0) + 1; };
const state = { reprocessing: [] as Array<{ documentId: string; reason: string }> };

vi.mock('@/modules/document-repository/components/syncfusion', async () => {
  const React = await import('react');
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  return {
    ButtonComponent: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => <button type="button" onClick={onClick}>{children}</button>,
    CheckBoxComponent: () => <input type="checkbox" readOnly />,
    ColumnDirective: () => null,
    ColumnsDirective: Pass,
    DropDownListComponent: () => <select />,
    DropDownButtonComponent: ({ children }: { children?: React.ReactNode }) => <button type="button">{children}</button>,
    GridComponent: ({ dataSource = [] }: { dataSource?: unknown[] }) => { gridRenders.count += 1; return <div data-testid="grid">{dataSource.length}</div>; },
    Inject: () => null, Page: () => null, Resize: () => null, Selection: () => null, Toolbar: () => null,
    SkeletonComponent: () => <div />,
    TextBoxComponent: () => <input />,
    ProgressBarComponent: () => <progress />,
  };
});
vi.mock('@/modules/document-repository/documentRepository.inbox.service', async (orig) => ({
  ...(await orig<object>()),
  fetchRepositorySource: vi.fn(async () => {
    hit('repository');
    const items = ['a', 'b', 'c'].map((id) => ({
      documentId: id, displayFileName: `${id}.png`, documentType: 'Invoice', schemaName: 'Invoice Processing', source: 'Web upload',
      documentStatus: 'ReviewRequired', repositoryStatus: 'ReviewRequired', confidence: 1, receivedAt: '2026-12-22T00:00:00Z', updatedAt: '2026-12-22T00:00:00Z',
    }));
    return { response: { items }, inReview: { ids: new Set<string>(), names: new Set<string>() } };
  }),
}));
vi.mock('@/features/schema-management/api/schemaArtifactApi', async (orig) => ({
  ...(await orig<object>()),
  getReprocessing: vi.fn(async () => { hit('reprocessing'); return state.reprocessing; }),
}));
vi.mock('@/features/review-workspace/fieldReview/exportsApi', async (orig) => ({
  ...(await orig<object>()),
  fetchExportList: vi.fn(async () => { hit('exports'); return [{ exportId: 'x1', documentId: 'z', status: 'Succeeded', createdAt: '2026-12-22T00:00:00Z' }]; }),
}));

import { store } from '@/store';
import { setAuthenticatedUser } from '@/store/authSlice';
import { LiveDocumentUpdates } from '@/app/providers/LiveDocumentUpdates';
import { resetLiveDocumentActivity } from '@/services/liveDocumentActivity';
import { DocumentInboxPageV2 } from './DocumentInboxPageV2';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
  resetLiveDocumentActivity();
  gridRenders.count = 0;
  state.reprocessing = [];
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  store.dispatch(setAuthenticatedUser({ userId: 'u1', userName: 'John', email: 'j@x', role: 'TenantAdmin', tenantId: 't1', tenantName: 'T', permissions: ['Documents.Read', 'Documents.Upload', 'Documents.Classify', 'Documents.Delete'] } as never));
});
afterEach(() => vi.useRealTimers());

describe('Documents grid during background refreshes', () => {
  it('does not redraw when the refreshed data is unchanged', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false, staleTime: 30_000 } } });
    render(
      <Provider store={store}><QueryClientProvider client={qc}><MemoryRouter initialEntries={['/documents/repository']}>
        <LiveDocumentUpdates /><DocumentInboxPageV2 />
      </MemoryRouter></QueryClientProvider></Provider>,
    );
    for (let i = 0; i < 5; i += 1) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    const afterLoad = gridRenders.count;
    for (let i = 0; i < 180; i += 1) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    console.log(`GRID_REDRAW afterLoad=${afterLoad} extraIn3min=${gridRenders.count - afterLoad} fetches=${JSON.stringify(fetches)}`);
    expect(fetches.repository).toBeGreaterThan(5); // the live refresh still runs
    expect(gridRenders.count - afterLoad).toBe(0);
  }, 60_000);

  it('still redraws when something really changes (a document starts reprocessing)', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false, staleTime: 30_000 } } });
    render(
      <Provider store={store}><QueryClientProvider client={qc}><MemoryRouter initialEntries={['/documents/repository']}>
        <LiveDocumentUpdates /><DocumentInboxPageV2 />
      </MemoryRouter></QueryClientProvider></Provider>,
    );
    for (let i = 0; i < 5; i += 1) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    const before = gridRenders.count;
    state.reprocessing = [{ documentId: 'a', reason: 'Schema changed' }];
    for (let i = 0; i < 20; i += 1) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(gridRenders.count).toBeGreaterThan(before);
  }, 60_000);
});
