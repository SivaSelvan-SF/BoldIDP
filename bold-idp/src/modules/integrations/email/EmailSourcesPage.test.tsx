import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { EmailSourcesPage } from './EmailSourcesPage';
import { POPUP_BLOCKED_MESSAGE, serverOrigin } from './emailSignIn';
import { chooseRowAction } from '../components/rowMenuTestUtils';

vi.mock('@syncfusion/ej2-react-dropdowns', async () => (await import('@/test/utils/syncfusionDropDownMock')).dropDownsModule);

const source = (over: Record<string, unknown> = {}) => ({
  id: 's1', name: 'Supplier invoices', type: 'Microsoft365', account: 'ap@contoso.example', mailboxAddress: 'ap@contoso.example', folder: 'Inbox/Invoices',
  allowedSenders: [], subjectContains: 'Invoice', onlyUnread: true, ignoreInlineImages: true, afterImport: 'MarkReadAndMove', importedFolder: 'Processed',
  failedFolder: 'Failed', maxRetries: 3, pollIntervalMinutes: 5, enabled: true, status: 'Active', connectionError: null,
  lastCheckedOn: '2026-11-23T09:42:00Z', createdOn: '2026-11-20T10:00:00Z', updatedOn: '2026-11-20T10:00:00Z', ...over,
});

let sources = [source(), source({ id: 's2', name: 'Finance shared mailbox', status: 'NeedsAttention', connectionError: 'Sign-in expired.' })];
let listFails = false;
let mode = 'Fake';
let readOnly = false;
const calls: Array<{ method: string; path: string; body?: unknown }> = [];

const server = setupServer(
  http.get(/\/api\/v1\/email-sources\/settings$/, () => HttpResponse.json({
    connectorMode: mode,
    providers: { Microsoft365: mode === 'Live', Gmail: mode === 'Live' },
    readOnlyProviders: readOnly ? ['Microsoft365'] : [],
  })),
  http.post(/\/api\/v1\/email-sources\/oauth\/(google|microsoft)\/start$/, async ({ request }) => {
    calls.push({ method: 'POST', path: 'start', body: await request.json() });
    calls.push({ method: 'POST', path: `start:${new URL(request.url).pathname.split('/').slice(-2)[0]}` });
    return HttpResponse.json({ authorizationUrl: 'https://accounts.example/auth?state=st1', state: 'st1' });
  }),
  http.get(/\/api\/v1\/email-sources\/oauth\/result/, () => HttpResponse.json({ status: 'Completed', connectionId: 'c1', account: 'po@example.com' })),
  http.get(/\/api\/v1\/email-sources\/activity/, () => HttpResponse.json({
    items: [
      { id: 'a1', sourceId: 's1', sourceName: 'Supplier invoices', receivedOn: '2026-11-23T09:42:00Z', from: 'billing@northwind.example', subject: 'Invoice INV-2024', attachmentCount: 1, result: 'Imported', detail: '1 file imported.', documentIds: ['d1'], occurredOn: '2026-11-23T09:42:00Z' },
      { id: 'a2', sourceId: 's1', sourceName: 'Supplier invoices', receivedOn: '2026-11-23T08:40:00Z', from: 'sales@unknown.example', subject: 'Offer', attachmentCount: 1, result: 'Skipped', detail: 'Sender is not on the allowed list.', documentIds: [], occurredOn: '2026-11-23T08:40:00Z' },
    ], page: 1, pageSize: 50, total: 2,
  })),
  http.get(/\/api\/v1\/email-sources\/folders/, () => HttpResponse.json(['Inbox', 'Invoices', 'Purchase Orders', 'Archive', 'Trash'])),
  http.get(/\/api\/v1\/email-sources$/, () => (listFails ? HttpResponse.json({ title: 'Down' }, { status: 500 }) : HttpResponse.json(sources))),
  http.post(/\/api\/v1\/email-sources$/, async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    calls.push({ method: 'POST', path: 'create', body });
    return HttpResponse.json(source({ id: 's3', ...body, status: 'Active' }), { status: 201 });
  }),
  http.post(/\/api\/v1\/email-sources\/([^/]+)\/(pause|resume|reconnect|poll-now)$/, async ({ request }) => {
    const path = new URL(request.url).pathname.split('/').slice(-2).join('/');
    calls.push(path.endsWith('reconnect') ? { method: 'POST', path, body: await request.json() } : { method: 'POST', path });
    return HttpResponse.json(source());
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  calls.length = 0;
  listFails = false;
  mode = 'Fake';
  readOnly = false;
  vi.restoreAllMocks();
  sources = [source(), source({ id: 's2', name: 'Finance shared mailbox', status: 'NeedsAttention', connectionError: 'Sign-in expired.' })];
});
afterAll(() => server.close());

const open = () => render(
  <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><EmailSourcesPage /></MemoryRouter>
  </QueryClientProvider></Provider>,
);

describe('Email sources page (S-009C)', () => {
  it('lists sources with status pills and the attention banner (AC-UI-01, AC-UI-02)', async () => {
    open();
    const table = await screen.findByRole('table', { name: 'Email Sources' });
    expect(within(table).getByText('Supplier invoices')).toBeInTheDocument();
    expect(within(table).getByText('Active')).toBeInTheDocument();
    expect(within(table).getByText('Needs Attention')).toBeInTheDocument();
    expect(within(table).getAllByText('Mark as read and move to a folder')).toHaveLength(2);
    expect(screen.getByText('1 email source stopped importing.')).toBeInTheDocument();
  });

  it('signs a source in again (AC-UI-02)', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Sign In Again' }));
    expect(await screen.findByText('Finance shared mailbox is signed in again.')).toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'POST', path: 's2/reconnect', body: { account: 'ap@contoso.example', connectionId: null } });
  });

  it('pauses a source (AC-UI-07)', async () => {
    open();
    await chooseRowAction('Supplier invoices', 'Pause');
    expect(await screen.findByText('Supplier invoices paused. New email stays in the mailbox.')).toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'POST', path: 's1/pause' });
  });

  it('syncs an active source immediately', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Sync Supplier invoices' }));
    expect(await screen.findByText('Supplier invoices will be checked within a minute.')).toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'POST', path: 's1/poll-now' });
  });

  it('clears the sync message after 5 seconds (BUG-0011)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      open();
      await user.click(await screen.findByRole('button', { name: 'Sync Supplier invoices' }));
      expect(await screen.findByText('Supplier invoices will be checked within a minute.')).toBeInTheDocument();
      await act(async () => { vi.advanceTimersByTime(5000); });
      expect(screen.queryByText('Supplier invoices will be checked within a minute.')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps an error message after 5 seconds (BUG-0011)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      server.use(http.post(/\/api\/v1\/email-sources\/([^/]+)\/poll-now$/, () => HttpResponse.json({ title: 'Down' }, { status: 500 })));
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      open();
      await user.click(await screen.findByRole('button', { name: 'Sync Supplier invoices' }));
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      await act(async () => { vi.advanceTimersByTime(6000); });
      expect(screen.getByRole('alert')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows activity with result pills (AC-UI-08)', async () => {
    open();
    const table = await screen.findByRole('table', { name: 'Email Activity' });
    expect(within(table).getByText('Imported')).toBeInTheDocument();
    expect(within(table).getByText('Sender is not on the allowed list.')).toBeInTheDocument();
  });

  it('shows an error with Try again when sources fail to load (AC-UI-09)', async () => {
    listFails = true;
    open();
    expect(await screen.findByText('Email Sources Unavailable')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
  });

  it('blocks saving without a name or account (AC-UI-05)', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add Email Source' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Email Source' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and Start' }));
    expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument();
    expect(within(dialog).getByText('Sign in first.')).toBeInTheDocument();
    expect(calls.filter((c) => c.path === 'create')).toHaveLength(0);
  });

  it('groups the dialog into Connect, What to import, After import and Review, and Save opens the step with the error', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add Email Source' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Email Source' });
    const tabs = within(dialog).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['1. Connect', '2. What to Import', '3. After Import', '4. Review']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).queryByRole('button', { name: 'Back' })).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(within(dialog).getByRole('tab', { name: '3. After Import' })).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getByRole('tabpanel', { name: '3. After Import' })).toContainElement(within(dialog).getByLabelText('Then'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(within(dialog).queryByRole('button', { name: 'Next' })).toBeNull();
    for (const term of ['Source', 'Mailbox', 'Imports', 'Checks', 'Then']) expect(within(dialog).getByText(term, { selector: 'dt' })).toBeInTheDocument();
    // Save stays available on every step; an error on Connect brings that step back.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and Start' }));
    expect(within(dialog).getByRole('tab', { name: '1. Connect' })).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument();
    expect(calls.filter((c) => c.path === 'create')).toHaveLength(0);
  });

  it('adds a Gmail source with only valid actions and posts it (AC-UI-03, AC-UI-06)', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add Email Source' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Email Source' });
    await userEvent.click(within(dialog).getByRole('radio', { name: /Gmail \/ Google Workspace/i }));
    await userEvent.type(within(dialog).getByLabelText('Name *'), 'Purchase orders');
    await userEvent.type(within(dialog).getByLabelText('Google Account *'), 'orders@example.com');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign in with Google' }));
    expect(within(dialog).getByText('orders@example.com')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Mailbox Address *')).toBeNull();
    await waitFor(() => expect(within(within(dialog).getByLabelText('Label to Watch')).getAllByRole('option').map((o) => o.textContent))
      .toEqual(['Inbox', 'Invoices', 'Purchase Orders', 'Archive', 'Trash']));

    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Only Unread Messages' }));
    const action = within(dialog).getByLabelText('Then');
    expect(within(action).getAllByRole('option').map((o) => o.textContent)).toEqual(['Archive', 'Move to Trash']);
    expect(within(dialog).queryByText(/should not be selected/i)).toBeNull();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and Start' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add Email Source' })).toBeNull());
    const created = calls.find((c) => c.path === 'create');
    expect(created?.body).toMatchObject({ name: 'Purchase orders', type: 'Gmail', account: 'orders@example.com', onlyUnread: false, afterImport: 'Archive', failedFolder: 'Bold IDP - Failed', mailboxAddress: null });
  });

  it('shows the imported folder only for move actions (AC-UI-04)', async () => {
    open();
    await chooseRowAction('Supplier invoices', 'Edit');
    const dialog = await screen.findByRole('dialog', { name: 'Edit email source' });
    expect(within(dialog).getByLabelText('Folder for Imported Emails *')).toHaveValue('Processed');
    await userEvent.selectOptions(within(dialog).getByLabelText('Then'), 'MarkRead');
    expect(within(dialog).queryByLabelText('Folder for Imported Emails *')).toBeNull();
  });

  it('shows the simulated-mode notice in Fake mode', async () => {
    open();
    expect(await screen.findByText(/Simulated mode: sign-in and mailboxes are simulated on the server/i)).toBeInTheDocument();
  });

  it('signs in through the popup in Live mode and saves the connection', async () => {
    mode = 'Live';
    const popup = { location: { href: '' }, closed: false, close: vi.fn() };
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add Email Source' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Email Source' });
    await userEvent.click(within(dialog).getByRole('radio', { name: /Gmail \/ Google Workspace/i }));
    await userEvent.type(within(dialog).getByLabelText('Name *'), 'Purchase orders');
    expect(within(dialog).queryByText(/Simulated sign-in/i)).toBeNull();

    await userEvent.click(await within(dialog).findByRole('button', { name: 'Sign in with Google' }));
    expect(openSpy).toHaveBeenCalledWith('about:blank', 'bold-idp-email-sign-in', expect.any(String));
    await waitFor(() => expect(popup.location.href).toBe('https://accounts.example/auth?state=st1'));
    window.dispatchEvent(new MessageEvent('message', { origin: serverOrigin(), data: { type: 'bold-idp-email-sign-in', state: 'st1' } }));

    expect(await within(dialog).findByText('po@example.com', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(calls.find((c) => c.path === 'start')?.body).toEqual({ clientOrigin: window.location.origin });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and Start' }));
    await waitFor(() => expect(calls.find((c) => c.path === 'create')?.body).toMatchObject({ type: 'Gmail', account: 'po@example.com', connectionId: 'c1' }));
  });

  it('explains a blocked popup', async () => {
    mode = 'Live';
    vi.spyOn(window, 'open').mockReturnValue(null);
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add Email Source' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Email Source' });
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Sign in with Microsoft' }));
    expect(await within(dialog).findByText(POPUP_BLOCKED_MESSAGE)).toBeInTheDocument();
  });

  it('adds a generic IMAP source with server, port, username and a masked password', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add Email Source' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Email Source' });
    await userEvent.click(within(dialog).getByRole('radio', { name: /^IMAP/i }));

    expect(within(dialog).getByLabelText('Port *')).toHaveValue('993');
    expect(within(dialog).queryByRole('button', { name: /Sign in with/i })).toBeNull();
    expect(within(dialog).getByLabelText('Password *')).toHaveAttribute('type', 'password');
    expect(within(dialog).getByLabelText('Then')).toHaveValue('MarkReadAndMove');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and Start' }));
    expect(await within(dialog).findByText('Enter the IMAP server.')).toBeInTheDocument();
    expect(within(dialog).getByText('Enter the username.')).toBeInTheDocument();
    expect(within(dialog).getByText('Enter the password.')).toBeInTheDocument();

    await userEvent.type(within(dialog).getByLabelText('Name *'), 'IMAP invoices');
    await userEvent.type(within(dialog).getByLabelText('Server *'), 'imap.example.com');
    await userEvent.type(within(dialog).getByLabelText('Username *'), 'ap@example.com');
    await userEvent.type(within(dialog).getByLabelText('Password *'), 's3cret');
    const action = within(dialog).getByLabelText('Then');
    expect(within(action).getAllByRole('option').map((o) => o.textContent)).toEqual(['Mark as read and move to a folder', 'Mark as read', 'Move to a folder', 'Delete email']);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and Start' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add Email Source' })).toBeNull());
    expect(calls.find((c) => c.path === 'create')?.body).toMatchObject({
      type: 'Imap', account: 'ap@example.com', imapHost: 'imap.example.com', imapPort: 993, password: 's3cret', connectionId: null,
      onlyUnread: true, afterImport: 'MarkReadAndMove', importedFolder: 'Processed', failedFolder: 'Failed', folder: 'INBOX',
    });
  });

  it('offers only Leave in mailbox when Microsoft 365 is read-only on the server', async () => {
    readOnly = true;
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add Email Source' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Email Source' });
    await userEvent.type(within(dialog).getByLabelText('Name *'), 'My invoices');
    await userEvent.type(within(dialog).getByLabelText('Microsoft Account *'), 'me@contoso.example');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign in with Microsoft' }));

    expect(await within(dialog).findByText(/Read-only access \(testing\)/i)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Mailbox Address *')).toHaveValue('me@contoso.example');
    const action = within(dialog).getByLabelText('Then');
    expect(within(action).getAllByRole('option').map((o) => o.textContent)).toEqual(['Leave in mailbox (read-only access)']);
    expect(within(dialog).queryByLabelText(/Folder for emails that fail/i)).toBeNull();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and Start' }));
    await waitFor(() => expect(calls.find((c) => c.path === 'create')?.body).toMatchObject({ type: 'Microsoft365', afterImport: 'LeaveInMailbox', mailboxAddress: 'me@contoso.example' }));
  });
});
