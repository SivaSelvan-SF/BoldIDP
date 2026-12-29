import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { MonitorPage } from './monitor/pages/MonitorPage';
import { AnalyticsPage } from './analytics/pages/AnalyticsPage';

describe('modules without real data', () => {
  it.each([
    ['Monitor', MonitorPage, 'Monitoring is currently under development', 'Live processing health will be available in a future release.', ['Throughput', 'Average duration (s)']],
    ['Analytics', AnalyticsPage, 'Analytics is currently under development', 'Automation and accuracy insights will be available in a future release.', ['STP rate over time (%)', 'Most corrected fields']],
  ])('%s shows the under-development message and no sample data', (heading, Page, title, text, sample) => {
    render(<MemoryRouter><Page /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
    sample.forEach((value) => expect(screen.queryByText(value)).not.toBeInTheDocument());
  });
});
