// Every endpoint needs a signed-in caller. In local development the server accepts requests without a token, so a call
// that forgets it only fails (401) once deployed.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { AUTH_TOKEN_KEY } from '@/services/httpBase';
import { fetchReviewWorkspace } from '@/features/review-workspace/services/reviewWorkspace.service';
import { getDocumentContent } from '@/features/review-workspace/services/DocumentViewerService';
import { useIntegrationDestinations } from '@/modules/integrations/hooks/useIntegrationDestinations';
import { useIntegrationSources } from '@/modules/integrations/hooks/useIntegrationSources';
import { fetchOneDriveFiles, testOneDriveConnection } from '@/modules/integrations/services/oneDriveCredentialService';

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  localStorage.setItem(AUTH_TOKEN_KEY, 'abc');
  fetchMock.mockReset().mockImplementation(async () => new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); });

it.each([
  ['review workspace', () => fetchReviewWorkspace('d1')],
  ['document content', () => getDocumentContent('d1')],
  ['OneDrive test', () => testOneDriveConnection({} as never)],
  ['OneDrive files', () => fetchOneDriveFiles({} as never)],
])('sends the token: %s', async (_name, call) => {
  await call().catch(() => undefined);
  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe('Bearer abc');
});

it('sends the token on every integration source and destination call', async () => {
  const sources = renderHook(() => useIntegrationSources()).result.current;
  const destinations = renderHook(() => useIntegrationDestinations()).result.current;
  await Promise.allSettled([
    sources.refetch(), sources.createSource({} as never), sources.updateSource('1', { version: 1 }), sources.deleteSource('1'), sources.testConnection('1'),
    destinations.refetch(), destinations.createDestination({} as never), destinations.updateDestination('1', { version: 1 }),
    destinations.deleteDestination('1'), destinations.testConnection('1'), destinations.manualDelivery('1', ['d1']),
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(11);
  for (const [, init] of fetchMock.mock.calls) expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer abc');
});
