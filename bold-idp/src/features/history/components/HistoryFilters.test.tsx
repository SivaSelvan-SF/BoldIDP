import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HistoryFilters, countActiveHistoryFilters } from './HistoryFilters';
import type { HistoryFilterState } from '../types/HistoryModels';

const empty: HistoryFilterState = { category: '', performedBy: '', eventType: '', from: '', to: '', search: '' };

describe('countActiveHistoryFilters', () => {
  it('counts the four filters behind the Filters button and the date range once; Search is not counted', () => {
    expect(countActiveHistoryFilters(empty)).toBe(0);
    expect(countActiveHistoryFilters({ ...empty, search: 'abc' })).toBe(0);
    expect(countActiveHistoryFilters({ ...empty, performedBy: 'Ann', from: '2026-01-01', to: '2026-01-31' })).toBe(2);
  });
});

describe('HistoryFilters', () => {
  // The Syncfusion date range picker reads window.matchMedia, which jsdom does not provide.
  beforeAll(() => {
    window.matchMedia = window.matchMedia ?? ((query: string) => ({
      matches: false, media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
      addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    }) as unknown as MediaQueryList);
  });

  it('keeps Search visible and hides the other filters until Filters is pressed', async () => {
    render(<HistoryFilters value={empty} users={['Ann']} eventTypes={['Uploaded']} onChange={vi.fn()} />);
    const toggle = screen.getByRole('button', { name: 'Filters' });
    expect(screen.getByLabelText('Search History')).toBeVisible();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('history-filter-fields')).not.toBeVisible();

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('history-filter-fields')).toBeVisible();
  });

  it('shows how many filters are set on the button', () => {
    render(<HistoryFilters value={{ ...empty, category: 'Review' as HistoryFilterState['category'], performedBy: 'Ann' }} users={['Ann']} eventTypes={[]} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Filters (2)' })).toBeInTheDocument();
  });
});
