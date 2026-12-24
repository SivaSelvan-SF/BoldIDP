import { expect, it, vi } from 'vitest';

const requestJson = vi.hoisted(() => vi.fn());
vi.mock('./apiClient', async (orig) => ({ ...(await orig<object>()), requestJson, isServerApiConfigured: () => true }));

import { getDocumentWorkspace } from './document.service';

// Work item 0001: the document page showed no export status, because this mapping dropped what the server sent.
it('keeps the export status the server sends for the document page', async () => {
  const sent = { status: 'PartlyExported', delivered: 1, failed: 1, paused: 2, sending: 0, total: 4, exportId: 'x', canRetry: true };
  requestJson.mockResolvedValue({ metadata: { documentId: 'd1', documentStatus: 'Completed', export: sent }, summary: { documentStatus: 'Completed' }, highlights: [] });
  expect((await getDocumentWorkspace('d1'))?.export).toEqual(sent);
});
