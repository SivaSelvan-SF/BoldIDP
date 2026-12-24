import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@syncfusion/ej2-react-dropdowns', async () => (await import('@/test/utils/syncfusionDropDownMock')).dropDownsModule);
vi.mock('@/modules/monitoring/useMonitoringQueries', () => ({
  useTransactions: vi.fn(),
}));

import { useTransactions } from '@/modules/monitoring/useMonitoringQueries';
import { TransactionsTab, stageOf } from './TransactionsTab';

const base = { schema: '', stage: '', status: '', period: '24h', page: 1 };

const renderTab = (stage = '') =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TransactionsTab filters={{ ...base, stage }} schemas={[]} canReview={false} onChange={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Monitor > Transactions Stage filter (BUG-0026)', () => {
  it('offers Export after Review', () => {
    vi.mocked(useTransactions).mockReturnValue({ isPending: false, isError: false, data: [] } as never);
    renderTab();
    const options = within(screen.getByLabelText('Stage')).getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['All', 'Ingest', 'Extract', 'Classify', 'Validate', 'Review', 'Export']);
  });

  it('labels the rows Export when the Export stage is selected', () => {
    vi.mocked(useTransactions).mockReturnValue({
      isPending: false,
      isError: false,
      data: [{ documentId: 'd1', displayFileName: 'exported.pdf', documentStatus: 'Completed', currentStage: 'Approved', uploadedAtUtc: '2026-01-01T00:00:00Z' }],
    } as never);
    renderTab('Export');
    expect(screen.getByText('exported.pdf').closest('tr')).toHaveTextContent('Export');
  });

  it('keeps the existing stage labels for the other stages', () => {
    expect(stageOf({ documentId: 'r', documentStatus: 'ReviewRequired', currentStage: 'ExtractionCompleted' })).toBe('Review');
    expect(stageOf({ documentId: 'x', documentStatus: 'Processing', currentStage: 'ExtractionProcessing' })).toBe('Extract');
    expect(stageOf({ documentId: 'i', documentStatus: 'Uploaded', currentStage: 'Registered' })).toBe('Ingest');
  });
});
