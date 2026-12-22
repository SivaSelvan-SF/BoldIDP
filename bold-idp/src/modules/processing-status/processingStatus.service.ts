import { isServerApiConfigured, requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import { getMockProcessingStatusRecord } from '@/services/mockData';
import { processingStatusRecordSchema, type ProcessingStatusRecordDto } from './processingStatus.schemas';
import type { ProcessingStatusRecord } from './types';

function delay<T>(value: T, wait = 160): Promise<T> {
  return new Promise((resolve) => window.setTimeout(() => resolve(value), wait));
}

function normalizeProcessingStatusRecord(documentId: string, record: Partial<ProcessingStatusRecordDto> & { documentStatus?: ProcessingStatusRecord['documentStatus']; startedAt?: string }): ProcessingStatusRecord {
  // Missing fields from the server get neutral values, never demo data: a real document must not show made-up stages,
  // confidence or dates.
  const now = new Date().toISOString();
  const fallback = {
    documentId,
    documentName: documentId,
    currentStage: '',
    status: 'Processing' as const,
    progress: 0,
    confidence: 0,
    startTime: now,
    lastUpdated: now,
    durationLabel: '',
    messages: [] as string[],
    stages: [],
    metrics: { ocrConfidence: 0, classificationConfidence: 0, extractionConfidence: 0, validationStatus: 'Warning' as const },
  };
  const parsed = processingStatusRecordSchema.parse({
    ...fallback,
    ...record,
    stages: record.stages ?? fallback.stages,
    metrics: record.metrics ?? fallback.metrics,
    startTime: record.startTime ?? record.startedAt ?? fallback.startTime,
    lastUpdated: record.lastUpdated ?? fallback.lastUpdated,
  });
  return {
    ...parsed,
    documentStatus: (record.documentStatus ?? parsed.status) as ProcessingStatusRecord['documentStatus'],
    startedAt: record.startedAt ?? parsed.startTime,
    currentStage: parsed.currentStage as ProcessingStatusRecord['currentStage'],
  };
}

function extractProcessingStatusRecord(response: unknown): ProcessingStatusRecordDto {
  if (!response || typeof response !== 'object') {
    throw new Error('Invalid processing status response. Expected an object payload.');
  }

  const payload = response as { data?: unknown; items?: unknown };
  if (payload.data && typeof payload.data === 'object') {
    return payload.data as ProcessingStatusRecordDto;
  }

  if (payload.items && typeof payload.items === 'object' && !Array.isArray(payload.items)) {
    return payload.items as ProcessingStatusRecordDto;
  }

  return response as ProcessingStatusRecordDto;
}

function fromMockProcessingStatusRecord(record: ReturnType<typeof getMockProcessingStatusRecord>): ProcessingStatusRecord {
  return {
    ...record,
    documentStatus: record.status,
    startedAt: record.startTime,
  };
}

export async function getProcessingStatus(documentId: string): Promise<ProcessingStatusRecord> {
  if (!documentId) {
    throw new Error('Document id is required');
  }

  if (isServerApiConfigured()) {
    const response = await requestJson<unknown>(API_ENDPOINTS.documents.status(documentId));
    return normalizeProcessingStatusRecord(documentId, extractProcessingStatusRecord(response));
  }

  return delay<ProcessingStatusRecord>(fromMockProcessingStatusRecord(getMockProcessingStatusRecord(documentId)));
}
