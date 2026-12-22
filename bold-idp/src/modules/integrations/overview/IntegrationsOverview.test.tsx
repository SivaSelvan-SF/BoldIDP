import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { IntegrationsOverview } from './IntegrationsOverview';
import { IntegrationsLayout } from './IntegrationsLayout';
import { IntegrationsPage } from '../pages/IntegrationsPage';

let fail = false;
const lists = {
  email: [{ id: 'e1', name: 'Supplier mailbox', status: 'NeedsAttention', connectionError: 'Sign-in expired. Sign in again.', lastCheckedOn: '2026-11-29T09:00:00Z' }],
  folders: [{ id: 'f1', name: 'Scanner inbox', status: 'Active', connectionError: null, lastCheckedOn: '2026-11-29T09:10:00Z', importedToday: 3 }],
  sftp: [
    { id: 's1', name: 'Vendor invoices', status: 'Running', lastError: null, lastCheckedOn: '2026-11-29T09:20:00Z', importedToday: 7 },
    { id: 's2', name: 'Claims feed', status: 'Draft', lastError: null, lastCheckedOn: null, importedToday: 0 },
  ],
  api: [{ id: 'a1', name: 'ERP push', enabled: false, rejected24h: 0, accepted24h: 0, lastReceivedOn: null }],
};

const reply = (body: Array<Record<string, unknown>>) => () => (fail ? HttpResponse.json({ title: 'Down' }, { status: 500 }) : HttpResponse.json(body));
const server = setupServer(
  http.get(/\/api\/v1\/email-sources$/, reply(lists.email)),
  http.get(/\/api\/v1\/folder-sources$/, reply(lists.folders)),
  http.get(/\/api\/v1\/sftp-sources$/, reply(lists.sftp)),
  http.get(/\/api\/v1\/api-sources$/, reply(lists.api)),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => { cleanup(); fail = false; });
afterAll(() => server.close());

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe('Integrations source health overview', () => {
  it('shows totals, the sources that need attention and a grid of every source', async () => {
    render(<QueryClientProvider client={client()}><MemoryRouter><IntegrationsOverview /><Where /></MemoryRouter></QueryClientProvider>);

    expect(screen.getByRole('heading', { level: 2, name: 'Source health' })).toBeInTheDocument();
    const grid = await screen.findByRole('region', { name: 'All sources' });
    // The Syncfusion grid fills its rows after it mounts.
    await within(grid).findByText('Supplier mailbox');
    for (const name of ['Supplier mailbox', 'Scanner inbox', 'Vendor invoices', 'Claims feed', 'ERP push']) {
      expect(within(grid).getByText(name)).toBeInTheDocument();
    }

    const kpi = (label: string) => screen.getByText(label, { selector: '.label' }).previousElementSibling?.textContent;
    expect(kpi('Sources')).toBe('5');
    expect(kpi('Working')).toBe('2');
    expect(kpi('Need attention')).toBe('1');
    expect(kpi('Paused or draft')).toBe('2');

    const review = screen.getByRole('link', { name: 'Review Supplier mailbox' });
    expect(review).toHaveAttribute('href', '/integrations/email-sources');
    expect(screen.getAllByText('Sign-in expired. Sign in again.').length).toBeGreaterThanOrEqual(1);

    await userEvent.click(within(grid).getByRole('button', { name: 'Open ERP push' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/integrations/api-sources/a1');
  });

  it('says so when no list can be loaded, and offers Try again', async () => {
    fail = true;
    render(<QueryClientProvider client={client()}><MemoryRouter><IntegrationsOverview /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText('Source health could not be loaded. The source pages in the menu still work.')).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('region', { name: 'All sources' })).toBeInTheDocument();
  });

  it('is the whole All sources page under the Integrations title', async () => {
    render(<QueryClientProvider client={client()}><MemoryRouter><IntegrationsPage /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByRole('heading', { level: 1, name: 'Integrations' })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'All sources' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Sources' })).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByText(/Upload is always/i)).toBeNull();
  });
});

describe('Integrations side navigation', () => {
  const renderAt = (path: string) => render(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<IntegrationsLayout />}>
            <Route path="/integrations" element={<p>Overview page</p>} />
            <Route path="/integrations/sftp-sources" element={<p>SFTP page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  it('links every Integrations page and marks the current one', async () => {
    renderAt('/integrations/sftp-sources');
    expect(screen.getByText('SFTP page')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Integrations navigation' });
    const link = (name: RegExp) => within(nav).getByRole('link', { name });
    expect(link(/^All sources/)).toHaveAttribute('href', '/integrations');
    expect(link(/^Email/)).toHaveAttribute('href', '/integrations/email-sources');
    expect(link(/^Watched folders/)).toHaveAttribute('href', '/integrations/watched-folders');
    expect(link(/^SFTP/)).toHaveAttribute('href', '/integrations/sftp-sources');
    expect(link(/^REST API/)).toHaveAttribute('href', '/integrations/api-sources');
    expect(link(/^Destinations/)).toHaveAttribute('href', '/integrations/destinations');
    expect(link(/^Deliveries/)).toHaveAttribute('href', '/integrations/deliveries');
    expect(link(/^Environment variables/)).toHaveAttribute('href', '/integrations/environment-variables');
    expect(within(nav).queryByRole('link', { name: /Upload/ })).toBeNull();
    expect(within(nav).queryByText(/Upload is always/i)).toBeNull();
    expect(within(nav).queryByRole('link', { name: /^Overview/ })).toBeNull();
    for (const planned of ['SharePoint', 'Cloud storage']) {
      expect(within(nav).getByText(planned).closest('[aria-disabled="true"]')).not.toBeNull();
      expect(within(nav).queryByRole('link', { name: new RegExp(planned) })).toBeNull();
    }
    expect(link(/^SFTP/)).toHaveAttribute('aria-current', 'page');
    expect(link(/^All sources/)).not.toHaveAttribute('aria-current');
  });

  it('shows how many sources of a type need attention', async () => {
    renderAt('/integrations');
    const nav = screen.getByRole('navigation', { name: 'Integrations navigation' });
    expect(await within(nav).findByLabelText('1 of 1 need attention')).toHaveTextContent('1');
    expect(within(nav).getByLabelText('2 sources')).toBeInTheDocument();
  });

  it('marks All sources as current on /integrations', () => {
    renderAt('/integrations');
    const nav = screen.getByRole('navigation', { name: 'Integrations navigation' });
    expect(within(nav).getByRole('link', { name: /^All sources/ })).toHaveAttribute('aria-current', 'page');
  });

  it('still renders the navigation and the page without a query client', () => {
    render(
      <MemoryRouter initialEntries={['/integrations']}>
        <Routes><Route element={<IntegrationsLayout />}><Route path="/integrations" element={<p>Overview page</p>} /></Route></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Overview page')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Integrations navigation' })).toBeInTheDocument();
  });
});
