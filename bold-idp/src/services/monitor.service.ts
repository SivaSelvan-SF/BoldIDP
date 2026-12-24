// S-011 Monitor: live pipeline, per-schema health and the error log (server ST-011).
import { ApiError, describeErrorBody, requestJson } from './apiClient';
import { API_ENDPOINTS, buildApiUrl } from './apiRoutes';
import { buildQuery } from './analytics.service';
import { authorizationHeader, reportUnauthorized } from './httpBase';

export const PIPELINE_STAGES = ['Ingest', 'Extract', 'Classify', 'Validate', 'Review', 'Export'] as const;
export type PipelineStageName = (typeof PIPELINE_STAGES)[number];

export type PipelineStageCount = { stage: PipelineStageName; count: number };

export type MonitorSchemaRow = {
  schemaName: string;
  kind: 'Process' | 'Classification';
  queue: number;
  throughputPerHour: number;
  stpRate: number | null;
  accuracy: number | null;
  health: 'Healthy' | 'Stuck';
};

export type MonitorOverview = { rows: MonitorSchemaRow[]; generatedAt: string };

export type ErrorLogItem = {
  date: string;
  transactionId: string;
  transactionName: string;
  event: 'Error' | 'Warning';
  schema?: string | null;
  step: string;
  description: string;
};

export type ErrorLogPage = { items: ErrorLogItem[]; total: number; page: number; pageSize: number };

export type ErrorLogFilter = { q?: string; level?: string; schema?: string; from?: string; to?: string; page?: number; pageSize?: number };

export function fetchPipeline() {
  return requestJson<PipelineStageCount[]>(API_ENDPOINTS.monitor.pipeline);
}

export function fetchMonitorOverview() {
  return requestJson<MonitorOverview>(API_ENDPOINTS.monitor.overview);
}

export type SchemaHealthLabel = 'Healthy' | 'NeedsAttention' | 'Unhealthy' | 'InsufficientData';

export type SchemaHealth = {
  schemaPackageId: string;
  schemaName: string;
  documentType: string;
  source: 'Prebuilt' | 'Custom';
  accuracy: number | null;
  reviewedDocuments: number;
  label: SchemaHealthLabel;
};

export function fetchSchemaHealth() {
  return requestJson<SchemaHealth[]>(API_ENDPOINTS.monitor.schemaHealth);
}

export function fetchErrorLog(filter: ErrorLogFilter) {
  return requestJson<ErrorLogPage>(buildQuery(API_ENDPOINTS.monitor.errors, filter));
}

export type ErrorLogCsv = { blob: Blob; truncated: boolean; total: number };

/** The filtered error log as CSV (server caps it at the newest 10,000 rows and says so in X-Truncated). */
export async function downloadErrorLogCsv(filter: Omit<ErrorLogFilter, 'page' | 'pageSize'>): Promise<ErrorLogCsv> {
  const path = buildQuery(API_ENDPOINTS.monitor.errors, { ...filter, format: 'csv' });
  const response = await fetch(buildApiUrl(path), { headers: { Accept: 'text/csv', ...authorizationHeader() } });
  if (!response.ok) {
    reportUnauthorized(response.status, path);
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // Not JSON.
    }
    const parsed = describeErrorBody(body, `Export failed with status ${response.status}`);
    throw new ApiError(parsed.message, response.status, parsed.fieldErrors, parsed.correlationId);
  }

  return {
    blob: await response.blob(),
    truncated: response.headers.get('X-Truncated') === 'true',
    total: Number(response.headers.get('X-Total-Count') ?? 0),
  };
}

/** Monitor > Transactions: GET /documents with the additive stage, schema, status and period filters (R7). */
export type TransactionFilter = { stage?: string; schema?: string; status?: string; from?: string; page: number; pageSize: number };

export type TransactionItem = {
  documentId: string;
  displayFileName?: string;
  fileName?: string;
  schemaName?: string | null;
  schema?: string | null;
  documentStatus?: string;
  currentStage?: string;
  uploadedAtUtc?: string;
  reviewStatus?: string;
};

export async function fetchTransactions(filter: TransactionFilter): Promise<TransactionItem[]> {
  const load = async (page: number, pageSize: number) => {
    const response = await requestJson<{ data?: TransactionItem[] } | TransactionItem[]>(
      buildQuery(API_ENDPOINTS.documents.list, { ...filter, page, pageSize }),
    );
    return Array.isArray(response) ? response : response.data ?? [];
  };
  const items = await load(filter.page, filter.pageSize);
  if (items.length < filter.pageSize) return items;
  // One extra row tells the page whether a next page exists (the list endpoint returns no total). It is asked for on its own:
  // a larger page size would move the start of every later page.
  return [...items, ...await load(filter.page * filter.pageSize + 1, 1)];
}
