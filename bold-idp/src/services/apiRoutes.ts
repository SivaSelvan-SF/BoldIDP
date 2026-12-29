const rawBaseUrl = (import.meta.env.VITE_BOLD_IDP_API_BASE_URL as string | undefined)
  ?? (import.meta.env.VITE_BOLD_IDP_SERVER_URL as string | undefined)
  ?? 'https://localhost:56432/';

export const API_BASE_URL = rawBaseUrl.replace(/\/$/, '');
export const API_VERSION_PREFIX = '/api/v1';

export const API_ENDPOINTS = {
  auth: {
    login: `${API_VERSION_PREFIX}/auth/login`,
    logout: `${API_VERSION_PREFIX}/auth/logout`,
    session: `${API_VERSION_PREFIX}/auth/session`,
    forgotPassword: `${API_VERSION_PREFIX}/auth/forgot-password`,
    resetPassword: `${API_VERSION_PREFIX}/auth/reset-password`,
  },
  tenant: {
    current: `${API_VERSION_PREFIX}/tenants/current`,
    byId: (tenantId: string) => `${API_VERSION_PREFIX}/tenants/${tenantId}`,
    dashboard: `${API_VERSION_PREFIX}/tenants/dashboard`,
  },
  documents: {
    list: `${API_VERSION_PREFIX}/documents`,
    upload: `${API_VERSION_PREFIX}/documents/upload`,
    detail: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}`,
    history: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/history`,
    workspace: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/workspace`,
    reviewWorkspace: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review-workspace`,
    status: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/status`,
    classification: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/classification`,
    extraction: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/extraction`,
    classificationOverride: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/classification/override`,
    repository: `${API_VERSION_PREFIX}/documents/repository`,
    recent: `${API_VERSION_PREFIX}/documents/recent`,
    complete: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/complete`,
    requestReview: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/request-review`,
  },
  processing: {
    ocr: `${API_VERSION_PREFIX}/processing/ocr`,
    extraction: `${API_VERSION_PREFIX}/processing/extraction`,
    classification: `${API_VERSION_PREFIX}/processing/classification`,
    stages: `${API_VERSION_PREFIX}/processing/stages`,
    jobProgress: (jobId: string) => `${API_VERSION_PREFIX}/processing/jobs/${jobId}/progress`,
  },
  review: {
    queue: `${API_VERSION_PREFIX}/review/queue`,
    workbench: `${API_VERSION_PREFIX}/review/workbench`,
    approvals: `${API_VERSION_PREFIX}/review/approvals`,
    validation: `${API_VERSION_PREFIX}/review/validation`,
    document: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review`,
    save: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review/save`,
    approve: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review/approve`,
    reject: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review/reject`,
    fields: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/review/fields`,
  },
  exports: {
    list: `${API_VERSION_PREFIX}/exports`,
    monitoring: `${API_VERSION_PREFIX}/exports/monitoring`,
    detail: (exportId: string) => `${API_VERSION_PREFIX}/exports/${exportId}`,
    history: (exportId: string) => `${API_VERSION_PREFIX}/exports/${exportId}/history`,
    attempts: (exportId: string) => `${API_VERSION_PREFIX}/exports/${exportId}/attempts`,
    retry: (exportId: string) => `${API_VERSION_PREFIX}/exports/${exportId}/retry`,
    documentStatus: (documentId: string) => `${API_VERSION_PREFIX}/documents/${documentId}/export-status`,
  },
  analytics: {
    summary: `${API_VERSION_PREFIX}/analytics/summary`,
    trends: `${API_VERSION_PREFIX}/analytics/trends`,
  },
  admin: {
    summary: `${API_VERSION_PREFIX}/admin/summary`,
    health: `${API_VERSION_PREFIX}/admin/health`,
  },
} as const;

export function isExternalApiConfigured() {
  return API_BASE_URL.length > 0;
}

export function buildApiUrl(path: string) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return isExternalApiConfigured() ? `${API_BASE_URL}${normalizedPath}` : normalizedPath;
}