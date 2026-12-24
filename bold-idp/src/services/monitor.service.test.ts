// 0001 (fault 11): Transactions asked for one row more than the page size, so every page after the first started one row too late.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchTransactions } from './monitor.service';

/** Pages like the server: skip (page - 1) * pageSize, then take pageSize. */
function serveDocuments(total: number) {
  const all = Array.from({ length: total }, (_, i) => ({ documentId: `d${i + 1}` }));
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const query = new URL(url, 'http://localhost').searchParams;
    const page = Number(query.get('page'));
    const size = Number(query.get('pageSize'));
    return new Response(JSON.stringify({ data: all.slice((page - 1) * size, page * size) }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }));
  return all.map((d) => d.documentId);
}

afterEach(() => vi.unstubAllGlobals());

describe('Monitor > Transactions paging', () => {
  it.each([7, 10, 11, 23])('shows every document once across the pages (%i documents)', async (total) => {
    const all = serveDocuments(total);
    const pageSize = 5;
    const seen: string[] = [];
    let page = 1;
    for (;;) {
      const rows = await fetchTransactions({ page, pageSize });
      seen.push(...rows.slice(0, pageSize).map((r) => r.documentId));
      if (rows.length <= pageSize) break; // the page shows Next while there is one row more than fits
      page += 1;
    }
    expect(seen).toEqual(all);
    expect(page).toBe(Math.ceil(total / pageSize));
  });
});
