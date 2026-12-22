import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { IntegrationsPage } from './IntegrationsPage';

describe('IntegrationsPage (All sources)', () => {
  it('shows only source health, without the Sources and Destinations tabs or cards', () => {
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><IntegrationsPage /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByRole('heading', { level: 1, name: 'Integrations' })).toBeInTheDocument();
    expect(screen.getByText('Manage document sources and export destinations.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Source health' })).toBeInTheDocument();

    // Links to the source types, Destinations, Deliveries and Environment variables now live in the side navigation.
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Sources' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Destinations' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Deliveries' })).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'Sources' })).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'Destinations' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open Sources' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open Destinations' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open Environment variables' })).toBeNull();
    expect(screen.queryByText(/Upload is always/i)).toBeNull();

    expect(screen.queryByRole('link', { name: 'Open Deliveries' })).toBeNull();
    expect(screen.queryByText('Operational Summary')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open Monitor' })).toBeNull();
    expect(screen.queryByText(/under development/i)).toBeNull();
    expect(screen.queryByText(/Return to dashboard/i)).toBeNull();
  });
});
