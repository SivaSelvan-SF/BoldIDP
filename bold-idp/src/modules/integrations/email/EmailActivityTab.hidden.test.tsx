import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const getEmailRuns = vi.fn(async () => []);
vi.mock('./emailIntakeApi', async (orig) => ({ ...(await orig<object>()), getEmailRuns: (...args: unknown[]) => getEmailRuns(...(args as [])) }));

import { EmailActivityTab } from './EmailActivityTab';

const setHidden = (value: boolean) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (value ? 'hidden' : 'visible') });

afterEach(() => { vi.useRealTimers(); setHidden(false); getEmailRuns.mockClear(); });

describe('Email activity auto-refresh', () => {
  it('refreshes every 30 s while visible, not while the tab is hidden, and at once when shown again', async () => {
    vi.useFakeTimers();
    render(<EmailActivityTab source={{ id: 's1' } as never} onSourceChanged={() => undefined} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(getEmailRuns).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(getEmailRuns).toHaveBeenCalledTimes(2);
    setHidden(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(120_000); });
    expect(getEmailRuns).toHaveBeenCalledTimes(2);
    setHidden(false);
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); await vi.advanceTimersByTimeAsync(10); });
    expect(getEmailRuns).toHaveBeenCalledTimes(3);
  });
});
