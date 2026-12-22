import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { WatchedFoldersPage } from '../folders/WatchedFoldersPage';

const folder = (over: Record<string, unknown>) => ({
  id: 'f1', name: 'Scanner inbox', path: 'D:\\Intake\\Scanner', includeSubfolders: false, fileTypes: ['PDF', 'JPG'], namePattern: null, settleSeconds: 30,
  afterImport: 'Move', processedFolder: 'Processed', failedFolder: 'Failed', maxRetries: 3, pollIntervalMinutes: 5, enabled: true, status: 'Active',
  connectionError: null, lastCheckedOn: '2026-11-24T09:42:00Z', importedToday: 4, createdOn: '2026-11-20T10:00:00Z', updatedOn: '2026-11-20T10:00:00Z', ...over,
});
const row = (id: string, sourceId: string, sourceName: string, from: string) => ({
  id, sourceId, sourceName, receivedOn: '2026-11-24T09:40:00Z', from, subject: 'Watched folder', attachmentCount: 1, result: 'Imported', detail: 'Moved.', documentIds: [], occurredOn: '2026-11-24T09:42:00Z',
});

const server = setupServer(
  http.get(/\/api\/v1\/folder-sources\/settings$/, () => HttpResponse.json({ enabled: true, allowedRoots: ['D:\\Intake'], fileTypes: ['PDF', 'JPG', 'PNG'], maxFileSizeMb: 100 })),
  http.get(/\/api\/v1\/folder-sources$/, () => HttpResponse.json([folder({}), folder({ id: 'f2', name: 'AP drop', path: 'D:\\Intake\\AP', enabled: false, status: 'Paused', importedToday: 0 })])),
  http.get(/\/api\/v1\/source-activity/, () => HttpResponse.json({ items: [row('a1', 'f1', 'Scanner inbox', 'scan-1.pdf'), row('a2', 'f2', 'AP drop', 'ap-1.pdf')], page: 1, pageSize: 100, total: 2 })),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => cleanup());
afterAll(() => server.close());

const open = () => render(
  <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><WatchedFoldersPage /></MemoryRouter>
  </QueryClientProvider></Provider>,
);

describe('source tables with a main action and a ⋯ menu', () => {
  it('shows Sync for a working source and the other actions in its menu', async () => {
    open();
    const table = await screen.findByRole('table', { name: 'Watched folders' });
    expect(within(table).getByText('4 today')).toBeInTheDocument();
    expect(within(table).getByRole('button', { name: 'Sync Scanner inbox' })).toBeInTheDocument();
    await userEvent.click(within(table).getByRole('button', { name: 'More actions for Scanner inbox' }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Edit', 'Pause', 'View activity', 'Delete']);
  });

  it('shows Resume for a paused source and does not repeat it in the menu', async () => {
    open();
    const table = await screen.findByRole('table', { name: 'Watched folders' });
    expect(within(table).getByRole('button', { name: 'Resume AP drop' })).toBeInTheDocument();
    expect(within(table).queryByRole('button', { name: 'Sync AP drop' })).toBeNull();
    await userEvent.click(within(table).getByRole('button', { name: 'More actions for AP drop' }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Edit', 'View activity', 'Delete']);
  });

  it('View activity shows only that source in the activity table, and Show all brings the rest back', async () => {
    open();
    const activity = await screen.findByRole('table', { name: 'Folder activity' });
    expect(within(activity).getByText('ap-1.pdf')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'More actions for Scanner inbox' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'View activity' }));
    expect(screen.getByText(/Showing activity for/)).toHaveTextContent('Showing activity for Scanner inbox only.');
    expect(within(activity).getByText('scan-1.pdf')).toBeInTheDocument();
    expect(within(activity).queryByText('ap-1.pdf')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Show all' }));
    expect(within(activity).getByText('ap-1.pdf')).toBeInTheDocument();
  });
});
