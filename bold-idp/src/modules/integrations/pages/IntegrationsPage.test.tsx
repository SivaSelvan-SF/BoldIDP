import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { IntegrationsPage } from './IntegrationsPage';

describe('IntegrationsPage', () => {
  it('shows the Sources, Destinations and Deliveries cards only, with a primary Open Deliveries action', () => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><IntegrationsPage /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByRole('heading', { level: 1, name: 'Integrations' })).toBeInTheDocument();
    expect(screen.getByText('Manage document sources, export destinations and delivery operations.')).toBeInTheDocument();
    ['Sources', 'Destinations', 'Deliveries'].forEach((name) => expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument());
    expect(screen.getAllByText('Coming Soon').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('link', { name: 'Open Deliveries' })).toHaveAttribute('href', '/integrations/deliveries');
    expect(screen.getByRole('link', { name: 'Open Deliveries' })).toHaveClass('button', 'primary');
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);
    expect(screen.queryByText('Operational Summary')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open Monitor' })).toBeNull();
    expect(screen.queryByText(/under development/i)).toBeNull();
    expect(screen.queryByText(/Return to dashboard/i)).toBeNull();
  });
});
