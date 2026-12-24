// Source activity is shared by the source pages (/source-activity). The Watched Folder UI is hidden (BUG-0028); its server API is unchanged.
import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';

export type SourceActivityDto = {
  id: string;
  sourceId: string;
  sourceName: string;
  receivedOn: string;
  from: string;
  subject: string;
  attachmentCount: number;
  result: 'Imported' | 'Skipped' | 'Failed' | string;
  detail: string;
  documentIds: string[];
  occurredOn: string;
};

export type SourceActivityPage = { items: SourceActivityDto[]; page: number; pageSize: number; total: number };

function unwrap<T>(response: unknown): T {
  const wrapped = response as { data?: unknown } | null;
  return (wrapped && typeof wrapped === 'object' && !Array.isArray(wrapped) && 'data' in wrapped && wrapped.data !== undefined ? wrapped.data : response) as T;
}

export async function fetchSourceActivity(sourceIds?: string[], pageSize = 50): Promise<SourceActivityPage> {
  const query = new URLSearchParams({ page: '1', pageSize: String(pageSize) });
  const page = unwrap<SourceActivityPage>(await requestJson<unknown>(`${API_ENDPOINTS.sourceActivity}?${query.toString()}`));
  if (!sourceIds) return page;
  const ids = new Set(sourceIds);
  return { ...page, items: (page?.items ?? []).filter((a) => ids.has(a.sourceId)) };
}
