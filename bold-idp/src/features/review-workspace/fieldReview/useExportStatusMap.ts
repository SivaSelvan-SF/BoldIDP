import { useQuery } from '@tanstack/react-query';
import { EXPORTS_ENABLED } from './exportsFlag';
import { fetchExportList, latestExportIdByDocument, latestExportStatusByDocument } from './exportsApi';

const EXPORT_POLL_MS = 30_000;

type ExportMaps = { status: Map<string, string>; id: Map<string, string> };
const sameMap = (a: Map<string, string>, b: Map<string, string>) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);
/** Previous maps when the refreshed export list gives the same statuses and ids. */
export function keepSameExportMaps(previous: unknown, next: unknown): ExportMaps {
  const old = previous as ExportMaps | undefined;
  const fresh = next as ExportMaps;
  return old && sameMap(old.status, fresh.status) && sameMap(old.id, fresh.id) ? old : fresh;
}

function useLiveExportStatusMap(enabled = true) {
  const query = useQuery({
    queryKey: ['exports', 'latest-by-document'],
    queryFn: async () => {
      const items = await fetchExportList();
      return { status: latestExportStatusByDocument(items), id: latestExportIdByDocument(items) };
    },
    enabled,
    staleTime: 15_000,
    refetchInterval: EXPORT_POLL_MS,
    // Maps are not compared by React Query: keep the previous result when nothing changed, so the grids do not redraw.
    structuralSharing: keepSameExportMaps,
    // A failed export lookup must never break the grid; rows simply show "Not Exported".
    retry: false,
  });
  return query.data?.status ?? new Map<string, string>();
}

const EMPTY_MAP = new Map<string, string>();
function useNoExportStatusMap(_enabled = true) {
  return EMPTY_MAP;
}

/**
 * documentId -> latest export status. The flag is a build-time constant, so the implementation is chosen once at
 * load: with the flag off no query (and no QueryClient) is involved and the screens behave exactly as before.
 */
export const useExportStatusMap: (enabled?: boolean) => Map<string, string> = EXPORTS_ENABLED ? useLiveExportStatusMap : useNoExportStatusMap;
