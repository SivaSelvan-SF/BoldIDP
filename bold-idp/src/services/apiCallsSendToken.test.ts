import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useIntegrationDestinations } from '@/modules/integrations/hooks/useIntegrationDestinations';
import { useIntegrationSources } from '@/modules/integrations/hooks/useIntegrationSources';
import { findEmailSource } from '@/modules/integrations/email/emailIntakeApi';
import { fetchOneDriveFiles, testOneDriveConnection } from '@/modules/integrations/services/oneDriveCredentialService';
import { getDocumentContent } from '@/features/review-workspace/services/DocumentViewerService';
import { fetchReviewWorkspace } from '@/features/review-workspace/services/reviewWorkspace.service';
import { AUTH_TOKEN_KEY } from './httpBase';

type Call = [string, () => Promise<unknown>];

/** Without the token the server answers 401, so the page fails for every signed-in user. */
describe('every web call to our API sends the sign-in token', () => {
  beforeEach(() => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'token-1');
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => new Response(init?.method ? '{}' : '[]', { status: 200, headers: { 'Content-Type': 'application/json' } })));
  });
  afterEach(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    vi.unstubAllGlobals();
  });

  async function expectToken([name, call]: Call) {
    vi.mocked(fetch).mockClear();
    await act(async () => { await call().catch(() => undefined); });
    expect(fetch, name).toHaveBeenCalledTimes(1);
    const init = vi.mocked(fetch).mock.calls[0][1];
    expect(new Headers(init?.headers).get('Authorization'), name).toBe('Bearer token-1');
    if (init?.body) expect(new Headers(init.headers).get('Content-Type'), name).toBe('application/json');
  }

  it('destinations: list, create, update, delete, test and deliver', async () => {
    const { result } = renderHook(() => useIntegrationDestinations());
    const api = result.current;
    const calls: Call[] = [
      ['list', () => api.refetch()],
      ['create', () => api.createDestination({ name: 'd' } as never)],
      ['update', () => api.updateDestination('d1', { version: 1 })],
      ['delete', () => api.deleteDestination('d1')],
      ['test', () => api.testConnection('d1')],
      ['deliver', () => api.manualDelivery('d1', ['doc'])],
    ];
    for (const call of calls) await expectToken(call);
  });

  it('sources: list, create, update, delete and test', async () => {
    const { result } = renderHook(() => useIntegrationSources());
    const api = result.current;
    const calls: Call[] = [
      ['list', () => api.refetch()],
      ['create', () => api.createSource({ name: 's' } as never)],
      ['update', () => api.updateSource('s1', { version: 1 })],
      ['delete', () => api.deleteSource('s1')],
      ['test', () => api.testConnection('s1')],
    ];
    for (const call of calls) await expectToken(call);
  });

  it('email intake, OneDrive and the review document calls', async () => {
    const calls: Call[] = [
      ['email intake', () => findEmailSource()],
      ['OneDrive test', () => testOneDriveConnection({} as never)],
      ['OneDrive files', () => fetchOneDriveFiles({} as never)],
      ['document content', () => getDocumentContent('doc')],
      ['review workspace', () => fetchReviewWorkspace('doc')],
    ];
    for (const call of calls) await expectToken(call);
  });

  it('no source file calls fetch without the token', () => {
    const files = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const missing = Object.entries(files)
      .filter(([path, code]) => !/\.test\.|\/test\/|apiSourceSnippets/.test(path) && /(?<![\w.'"`])fetch\(/.test(code))
      .filter(([, code]) => !/authorizationHeader\(|readAuthToken\(/.test(code))
      .map(([path]) => path);
    expect(missing).toEqual([]);
  });
});
