import { useEffect, useMemo, useRef } from 'react';
import { replaceEqualDeep, useQuery, useQueryClient, type Query } from '@tanstack/react-query';
import { buildRepositoryInbox, fetchRepositorySource, repositoryStatusSignature, type RepositorySource } from './documentRepository.inbox.service';
import { STATUS_POLL_INTERVAL_MS } from '@/hooks/useDocumentStatusQuery';
import { reportDocumentStatuses } from '@/services/liveDocumentActivity';
import { isStillProcessingStatus } from '@/services/stillProcessing';
import { EXPORTING_POLL_MS } from '@/features/review-workspace/fieldReview/documentExport';
import type { ApprovalFilter, RepositoryBusinessStatus, RepositorySortKey, RepositoryInboxViewModel } from './types';

export type RepositoryInboxQueryState = {
  page: number;
  pageSize: number;
  searchText: string;
  status: 'All' | RepositoryBusinessStatus;
  sortBy: RepositorySortKey;
  source: 'All' | string;
  documentType: 'All' | string;
  schemaName?: 'All' | string;
  exportStatus?: 'All' | string;
  confidenceBand: 'All' | 'High' | 'Medium' | 'Low';
  assignedReviewer: 'All' | string;
  approval?: ApprovalFilter;
};

export const documentRepositoryInboxQueryKeys = {
  source: ['documents', 'repository', 'source'] as const,
};

/** True only while the server is still working on the document; the same rule the app-wide live refresh uses. */
export const isRepositoryItemStillProcessing = isStillProcessingStatus;

/** Counts read this recently were read together with the list, so they need no second request. */
const JUST_READ_MS = 2_000;

/**
 * The Documents list. GET documents/repository takes no page, search or filter: it always returns every document. So the
 * list is loaded once and the page, tab, search and filters are applied to it here, without another request. It stays
 * current through the live heartbeat, a reload on every visit, and the quick poll below. If the server ever pages this
 * endpoint, the paging values must go back into the key and the request.
 */
export function useDocumentRepositoryInboxQuery(query: RepositoryInboxQueryState) {
  const queryClient = useQueryClient();
  const lastStatuses = useRef<string>();
  const queryKey = JSON.stringify(query);
  // One view per loaded list: the grid and the polling decision below share it.
  const toView = useMemo(() => {
    const params = JSON.parse(queryKey) as RepositoryInboxQueryState;
    let last: { source: RepositorySource; view: RepositoryInboxViewModel } | undefined;
    return (source: RepositorySource) => {
      // A refresh with the same content keeps the same view, so the grid is not redrawn.
      if (last?.source !== source) last = { source, view: replaceEqualDeep(last?.view, buildRepositoryInbox(source, params)) };
      return last.view;
    };
  }, [queryKey]);

  const result = useQuery({
    queryKey: documentRepositoryInboxQueryKeys.source,
    queryFn: async () => {
      const source = await fetchRepositorySource();
      // The sidebar review badge reads the review queue API, which has no knowledge of repository polling.
      // Refresh it whenever the observed document statuses change (e.g. Processing -> Review Required).
      // Done here, not in an effect on the load time, so an unchanged refresh does not re-render the page.
      const signature = repositoryStatusSignature(source);
      if (lastStatuses.current !== signature) {
        const firstLoad = lastStatuses.current === undefined;
        lastStatuses.current = signature;
        // On the first load nothing has changed yet: only counts older than this visit are read again.
        const predicate = (cached: Query) => !firstLoad
          || (cached.state.fetchStatus === 'idle' && cached.state.dataUpdatedAt < Date.now() - JUST_READ_MS);
        void queryClient.invalidateQueries({ queryKey: ['reviewQueue'], predicate });
        void queryClient.invalidateQueries({ queryKey: ['reviews'], predicate });
      }
      return source;
    },
    select: toView,
    staleTime: 30_000,
    // Another user may have acquired or released a review lock since the last visit.
    refetchOnMount: 'always',
    refetchInterval: (current) => (
      current.state.data && toView(current.state.data).items.some((item) => isRepositoryItemStillProcessing(item.documentStatus, item.currentStage))
        ? STATUS_POLL_INTERVAL_MS
        : current.state.data && toView(current.state.data).items.some((item) => item.export?.status === 'Exporting') ? EXPORTING_POLL_MS : false
    ),
  });

  const items = result.data?.items;
  useEffect(() => {
    if (items) reportDocumentStatuses(items);
  }, [items]);

  return result;
}
