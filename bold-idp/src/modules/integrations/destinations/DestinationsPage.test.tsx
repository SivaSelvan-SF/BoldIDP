import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DestinationsPage } from './DestinationsPage';
import * as envApi from '../environment/environmentVariablesApi';
import * as api from './destinationsApi';
import * as catalogApi from '@/features/schema-management/catalog/api/schemaCatalogApi';

describe('DestinationsPage', () => {
  it('opens the SFTP wizard and validates the first step', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
    vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><DestinationsPage /></MemoryRouter>
      </QueryClientProvider></Provider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add SFTP' }));
    await userEvent.click(screen.getByRole('tab', { name: '2. File Format & Naming' }));
    expect(screen.getByRole('tab', { name: '2. File Format & Naming', selected: true })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Enter a destination name.');
  });

  it('offers "Create Folder if It Does Not Exist" for SFTP, off by default', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
    vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><DestinationsPage /></MemoryRouter>
      </QueryClientProvider></Provider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add SFTP' }));
    const box = screen.getByRole('checkbox', { name: 'Create Folder if It Does Not Exist' });
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    expect(box).toBeChecked();
  });
});

describe('DestinationsPage errors', () => {
  it('shows a save error only inside the dialog, not again on the page (issue 13)', async () => {
    const message = "Same database already added in the destination. Two destinations writing one table would duplicate or replace each other's rows: Choose another database.";
    const saved = { id: 'd1', name: 'BoldIDP database', destinationType: 'SqlDatabase', isEnabled: true, version: 1,
      configurationJson: JSON.stringify({ dbType: 'PostgreSQL', server: 's', database: 'd', schema: 'public', schemaMappings: '{}' }) };
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => (init?.method === 'PUT'
      ? { ok: false, status: 409, statusText: 'Conflict', json: async () => ({ error: message }) }
      : { ok: true, json: async () => [saved] })));
    vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
    vi.spyOn(catalogApi, 'listSchemaPackages').mockResolvedValue({ items: [] } as never);
    vi.spyOn(api, 'listTables').mockResolvedValue([]);
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><DestinationsPage /></MemoryRouter>
      </QueryClientProvider></Provider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Edit BoldIDP database' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const shown = await screen.findAllByText(message);
    expect(shown).toHaveLength(1);
    expect(screen.getByRole('dialog')).toContainElement(shown[0]);
  });
});

describe('DestinationsPage save notice', () => {
  const sftp = { id: 'd2', name: 'Partner SFTP', destinationType: 'SFTP', isEnabled: true, version: 1,
    configurationJson: JSON.stringify({ host: 'h', port: '22', username: 'u', secret: 'S', destDir: '/in', authType: 'SSH Key', format: 'JSON' }) };
  const setup = async () => {
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => ({ ok: true, status: 200, json: async () => (init?.method === 'PUT' ? sftp : [sftp]) })));
    vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
    vi.spyOn(catalogApi, 'listSchemaPackages').mockResolvedValue({ items: [] } as never);
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><DestinationsPage /></MemoryRouter>
      </QueryClientProvider></Provider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Partner SFTP' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Partner SFTP saved.');
  };

  it('closes the saved notice by itself after 3 seconds', async () => {
    await setup();
    await waitFor(() => expect(screen.queryByText('Partner SFTP saved.')).toBeNull(), { timeout: 4500 });
  }, 8000);

  it('closes the saved notice with its close icon', async () => {
    await setup();
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByText('Partner SFTP saved.')).toBeNull();
  });
});

describe('column mapping helpers', () => {
  it('maps a field to a column and replaces an earlier field for the same column', async () => {
    const { setColumnField, readColumnMap } = await import('./destinationConfig');
    let cfg: Record<string, string> = { columnMap: '{}' };
    cfg = { columnMap: setColumnField(cfg, 'InvoiceNo', 'invoiceNumber') };
    cfg = { columnMap: setColumnField(cfg, 'InvoiceNo', 'vendorName') };
    expect(readColumnMap(cfg)).toEqual({ vendorName: 'InvoiceNo' });
    cfg = { columnMap: setColumnField(cfg, 'InvoiceNo', '') };
    expect(readColumnMap(cfg)).toEqual({});
  });
});
