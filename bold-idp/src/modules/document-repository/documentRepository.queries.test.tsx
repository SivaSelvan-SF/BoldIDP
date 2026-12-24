import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

vi.mock('./documentRepository.inbox.service', () => ({
  fetchRepositorySource: vi.fn(),
  repositoryStatusSignature: () => '',
  buildRepositoryInbox: () => ({ items: [] }),
}));
vi.mock('@/services/liveDocumentActivity', () => ({ reportDocumentStatuses: vi.fn() }));

import { fetchRepositorySource } from './documentRepository.inbox.service';
import { useDocumentRepositoryInboxQuery, type RepositoryInboxQueryState } from './documentRepository.queries';

const query: RepositoryInboxQueryState = {
  page: 1, pageSize: 10, searchText: '', status: 'All', sortBy: 'receivedAtDesc',
  source: 'All', documentType: 'All', confidenceBand: 'All', assignedReviewer: 'All',
};

describe('useDocumentRepositoryInboxQuery', () => {
  it('refetches on mount even when cached data is still fresh', async () => {
    vi.mocked(fetchRepositorySource).mockResolvedValue({} as never);
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

    const first = renderHook(() => useDocumentRepositoryInboxQuery(query), { wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    first.unmount();
    expect(fetchRepositorySource).toHaveBeenCalledTimes(1);

    renderHook(() => useDocumentRepositoryInboxQuery(query), { wrapper });
    await waitFor(() => expect(fetchRepositorySource).toHaveBeenCalledTimes(2));
  });
});
