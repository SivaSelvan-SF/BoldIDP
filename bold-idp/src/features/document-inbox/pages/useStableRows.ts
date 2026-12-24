import { useRef } from 'react';

/**
 * Background refreshes rebuild the Documents rows every time, even when nothing changed.
 * This hands back the previous rows until their content really changes, so the grid
 * does not redraw (no flash, scroll position and selection stay as they are).
 */
export function useStableRows<T>(rows: T[]): T[] {
  const last = useRef<{ key: string; rows: T[] } | null>(null);
  const key = JSON.stringify(rows);
  if (last.current === null || last.current.key !== key) last.current = { key, rows };
  return last.current.rows;
}
