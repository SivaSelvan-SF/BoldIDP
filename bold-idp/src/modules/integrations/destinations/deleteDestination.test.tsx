// Work item 0001: deleting a destination asks first and says what happens to the exports that wait for it.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import authSlice from '@/store/authSlice';
import { DestinationsPage } from './DestinationsPage';

const saved = { id: 'd1', name: 'ERP', destinationType: 'RESTWebhook', isEnabled: true, version: 1, configurationJson: '{"url":"https://erp.example.com"}' };

function open(waiting: number | 'error') {
  const deleted: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'DELETE') { deleted.push(url); return new Response(null, { status: 204 }); }
    if (String(url).endsWith('/waiting-exports')) {
      return waiting === 'error' ? new Response('{}', { status: 500 }) : new Response(JSON.stringify({ count: waiting }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify([saved]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }));
  render(
    <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><DestinationsPage /></MemoryRouter>
    </QueryClientProvider></Provider>,
  );
  return deleted;
}
const ask = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Delete ERP' }));
  return screen.findByRole('dialog', { name: 'Delete ERP?' });
};

describe('Delete a destination', () => {
  it('deletes nothing until the person confirms, and Cancel keeps it', async () => {
    const deleted = open(0);
    const dialog = await ask();
    expect(await within(dialog).findByText(/No exports are waiting/)).toBeInTheDocument();
    expect(deleted).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deleted).toEqual([]);
    expect(screen.getByRole('button', { name: 'Delete ERP' })).toBeInTheDocument();
  });

  it('says how many exports wait and what happens to them', async () => {
    const deleted = open(4);
    const dialog = await ask();
    expect(await within(dialog).findByText(/4 exports are waiting for it. They will stop, will not be sent anywhere else and cannot be retried./)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete destination' }));
    await waitFor(() => expect(deleted).toHaveLength(1));
    expect(await screen.findByText('ERP deleted.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('warns when the number is not known', async () => {
    open('error');
    const dialog = await ask();
    expect(await within(dialog).findByText(/could not be checked. Any that wait will stop/)).toBeInTheDocument();
  });
});
