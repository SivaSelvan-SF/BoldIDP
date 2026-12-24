import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useStableRows } from './useStableRows';

describe('useStableRows', () => {
  it('keeps the same rows when a refresh brings back identical content', () => {
    const { result, rerender } = renderHook(({ rows }) => useStableRows(rows), { initialProps: { rows: [{ id: 'a', status: 'ReviewRequired' }] } });
    const first = result.current;
    rerender({ rows: [{ id: 'a', status: 'ReviewRequired' }] });
    expect(result.current).toBe(first);
  });
  it('gives the new rows when anything changed', () => {
    const { result, rerender } = renderHook(({ rows }) => useStableRows(rows), { initialProps: { rows: [{ id: 'a', status: 'Processing' }] } });
    const next = [{ id: 'a', status: 'ReviewRequired' }];
    rerender({ rows: next });
    expect(result.current).toBe(next);
  });
});
