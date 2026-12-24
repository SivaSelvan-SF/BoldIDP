import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import authSlice from '@/store/authSlice';
import * as apiClient from '@/services/apiClient';
import * as catalogApi from '@/features/schema-management/catalog/api/schemaCatalogApi';
import * as envApi from '../environment/environmentVariablesApi';
import { DestinationsPage } from './DestinationsPage';

vi.mock('@syncfusion/ej2-react-dropdowns', async () => (await import('@/test/utils/syncfusionDropDownMock')).dropDownsModule);

const KEY = 'SHA256:AAAA';
const base = { host: 'h', port: '22', username: 'u', secret: '', destDir: '/in', authType: 'Password', format: 'JSON' };
const dest = (extra: Record<string, string>) => ({
  id: 'd9', name: 'Partner SFTP', destinationType: 'SFTP', isEnabled: true, version: 3, savedSecrets: ['secret'], configurationJson: JSON.stringify({ ...base, ...extra }),
});

/** Work item 0001: the SFTP server's host key is accepted by a person. */
describe('SFTP destination host key', () => {
  let sent: Record<string, string>[];
  let tested: Record<string, string>[];

  function open(list: object[]) {
    sent = [];
    tested = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method) sent.push(JSON.parse(String((JSON.parse(String(init.body)) as { configurationJson: string }).configurationJson)) as Record<string, string>);
      return { ok: true, status: 200, json: async () => (init?.method ? dest({}) : list) };
    }));
    vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
    vi.spyOn(catalogApi, 'listSchemaPackages').mockResolvedValue({ items: [] } as never);
    vi.spyOn(apiClient, 'requestJson').mockImplementation(async (url: string, init?: RequestInit) => {
      if (!url.endsWith('/test')) return [] as never;
      const cfg = JSON.parse((JSON.parse(String(init?.body)) as { configurationJson: string }).configurationJson) as Record<string, string>;
      tested.push(cfg);
      if (cfg.hostKeyFingerprint === KEY) return { result: 'Success', message: 'Connected.', hostKey: KEY } as never;
      return { result: 'FailedConnectivity', message: 'refused', hostKey: KEY, hostKeyStatus: cfg.hostKeyFingerprint ? 'Changed' : 'Unknown' } as never;
    });
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><DestinationsPage /></MemoryRouter>
      </QueryClientProvider></Provider>,
    );
  }
  const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));
  const saveButton = () => screen.getByRole('button', { name: 'Save' });
  afterEach(() => { vi.restoreAllMocks(); });

  it('shows the key of a new server and saves only after it is accepted', async () => {
    open([]);
    await click('Add SFTP');
    await userEvent.type(screen.getByLabelText(/^(Destination )?Name/i), 'New');
    await userEvent.type(screen.getByLabelText('SFTP Host / Server *'), 'h');
    await userEvent.type(screen.getByLabelText('SSH Username *'), 'u');
    await userEvent.type(screen.getByLabelText('Target Remote Directory *'), '/in');
    expect(saveButton()).toBeDisabled();
    expect(screen.getByText(/Test the connection and accept the server's host key/)).toBeInTheDocument();

    await click('Test Connection');
    expect(await screen.findByText(KEY)).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();

    await click('Accept this key');
    await waitFor(() => expect(tested).toHaveLength(2)); // tested again, now with the key
    expect(await screen.findByText('Connected')).toBeInTheDocument();
    await userEvent.click(saveButton());
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].hostKeyFingerprint).toBe(KEY);
  });

  it('asks for a key that was recorded automatically to be confirmed', async () => {
    open([dest({ hostKeyFingerprint: KEY, hostKeyRecordedAutomatically: 'true' })]);
    expect(await screen.findByText(/Recorded automatically, please confirm/)).toBeInTheDocument();
    await click('Edit Partner SFTP');
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText(KEY)).toBeInTheDocument();
    expect(dialog.getByText('Recorded automatically, please confirm')).toBeInTheDocument();
    await click('Confirm host key');
    expect(dialog.queryByText('Recorded automatically, please confirm')).toBeNull();
    await userEvent.click(saveButton());
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].hostKeyFingerprint).toBe(KEY);
    expect(sent[0]).not.toHaveProperty('hostKeyRecordedAutomatically');
  });

  it('needs the key again when the host changes', async () => {
    open([dest({ hostKeyFingerprint: KEY })]);
    await click('Edit Partner SFTP');
    expect(saveButton()).toBeEnabled();
    await userEvent.type(screen.getByLabelText('SFTP Host / Server *'), 'x');
    expect(saveButton()).toBeDisabled();
    expect(screen.queryByText(KEY)).toBeNull();
  });

  it('shows both keys when the server has another one, and saves the accepted one', async () => {
    open([dest({ hostKeyFingerprint: 'SHA256:OLD' })]);
    await click('Edit Partner SFTP');
    await click('Test Connection');
    expect(await screen.findByText(KEY)).toBeInTheDocument();
    expect(screen.getByText('SHA256:OLD')).toBeInTheDocument();
    await click('Accept the new key');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].hostKeyFingerprint).toBe(KEY);
  });

  it('lets an older destination without a key be saved: the server records it', async () => {
    open([dest({})]);
    await click('Edit Partner SFTP');
    expect(screen.getByText(/recorded at the next connection/)).toBeInTheDocument();
    expect(saveButton()).toBeEnabled();
  });
});
