import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import authSlice from '@/store/authSlice';
import * as apiClient from '@/services/apiClient';
import * as catalogApi from '@/features/schema-management/catalog/api/schemaCatalogApi';
import * as envApi from '../environment/environmentVariablesApi';
import { DestinationsPage } from './DestinationsPage';

vi.mock('@syncfusion/ej2-react-dropdowns', async () => (await import('@/test/utils/syncfusionDropDownMock')).dropDownsModule);

/** The server never sends a saved secret back: it sends a blank value and lists the name in savedSecrets. */
const saved = {
  id: 'd9', name: 'Partner SFTP', destinationType: 'SFTP', isEnabled: true, version: 3, savedSecrets: ['secret'],
  configurationJson: JSON.stringify({ host: 'h', port: '22', username: 'u', secret: '', destDir: '/in', authType: 'Password', format: 'JSON' }),
};
const NOTE = 'A value is saved. Leave blank to keep it.';

describe('saved destination secrets', () => {
  let puts: Record<string, unknown>[];

  beforeEach(async () => {
    puts = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') puts.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return { ok: true, status: 200, json: async () => (init?.method === 'PUT' ? saved : [saved]) };
    }));
    vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
    vi.spyOn(catalogApi, 'listSchemaPackages').mockResolvedValue({ items: [] } as never);
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><DestinationsPage /></MemoryRouter>
      </QueryClientProvider></Provider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Partner SFTP' }));
  });

  it('keeps the saved secret when it is not re-entered', async () => {
    expect(screen.getByText(NOTE)).toBeInTheDocument();
    expect(screen.getByLabelText('Password *')).toHaveValue('');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(JSON.parse(String(puts[0].configurationJson))).toMatchObject({ secret: '' });
  });

  it('tests with the saved secret by naming the destination', async () => {
    const request = vi.spyOn(apiClient, 'requestJson').mockImplementation(async (url: string) => (url.endsWith('/test') ? { result: 'Success', message: 'ok' } : []) as never);
    await userEvent.click(screen.getByRole('button', { name: 'Test Connection' }));
    const testCall = () => request.mock.calls.find(([url]) => url.endsWith('/test'));
    await waitFor(() => expect(testCall()).toBeDefined());
    expect(JSON.parse(String(testCall()?.[1]?.body))).toMatchObject({ destinationId: 'd9' });
  });

  it.each([['SFTP Host / Server *', 'other'], ['SSH Port', '1'], ['SSH Username *', 'x']])('asks for the secret again when %s changes', async (label, text) => {
    await userEvent.type(screen.getByLabelText(label), text);
    expect(screen.queryByText(NOTE)).toBeNull();
    expect(screen.getByText('The address or user name changed. Enter it again.')).toBeInTheDocument();
  });

  it('does not promise the saved secret after the authentication method changes', async () => {
    expect(screen.getByText(NOTE)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Auth Method'), 'SSH Key');
    expect(screen.getByLabelText('Private key file *')).toBeInTheDocument();
    expect(screen.queryByText(NOTE)).toBeNull();
  });
});

/** env:NAME references are visible, so the browser would send them on to whatever address is typed. */
describe('environment secrets of a saved destination', () => {
  const reference = {
    id: 'd8', name: 'Env SFTP', destinationType: 'SFTP', isEnabled: true, version: 1, savedSecrets: [],
    configurationJson: JSON.stringify({ host: 'h', port: '22', username: 'u', secret: 'env:PARTNER', destDir: '/in', authType: 'Password', format: 'JSON' }),
  };
  let puts: Record<string, unknown>[];

  async function open(dest: object, name: string) {
    puts = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') puts.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return { ok: true, status: 200, json: async () => (init?.method === 'PUT' ? dest : [dest]) };
    }));
    vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([{ id: 'v1', name: 'PARTNER' }] as never);
    vi.spyOn(catalogApi, 'listSchemaPackages').mockResolvedValue({ items: [] } as never);
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><DestinationsPage /></MemoryRouter>
      </QueryClientProvider></Provider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: `Edit ${name}` }));
  }
  const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }));
  afterEach(() => { vi.restoreAllMocks(); });
  const WARNING = /No password, key or token is entered/;

  it('clears a chosen env secret when the address changes and says it was chosen again', async () => {
    await open(reference, 'Env SFTP');
    await screen.findByRole('option', { name: 'env:PARTNER' });
    expect(screen.getByLabelText('Password *')).toHaveValue('env:PARTNER');
    await userEvent.type(screen.getByLabelText('SFTP Host / Server *'), 'x');
    expect(screen.getByLabelText('Password *')).toHaveValue('');
    expect(screen.getByText('The address or user name changed. Enter it again.')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Password *'), 'env:PARTNER');
    const request = vi.spyOn(apiClient, 'requestJson').mockImplementation(async (url: string, init?: RequestInit) => (!url.endsWith('/test') ? []
      : String(init?.body).includes('hostKeyFingerprint') ? { result: 'Success', message: 'ok' } : { result: 'FailedConnectivity', message: 'key', hostKey: 'SHA256:K', hostKeyStatus: 'Unknown' }) as never);
    await userEvent.click(screen.getByRole('button', { name: 'Test Connection' }));
    await waitFor(() => expect(request.mock.calls.some(([url]) => url.endsWith('/test'))).toBe(true));
    expect(JSON.parse(String(request.mock.calls.find(([url]) => url.endsWith('/test'))?.[1]?.body))).toMatchObject({ secretsEnteredAgain: true });
    // The new server's host key must be accepted as well before the save (0001).
    await userEvent.click(await screen.findByRole('button', { name: 'Accept this key' }));
    await save();
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]).toMatchObject({ secretsEnteredAgain: true });
    expect(JSON.parse(String(puts[0].configurationJson))).toMatchObject({ host: 'hx', secret: 'env:PARTNER' });
  });

  it('keeps the env secret and sends no confirmation when the address is the same', async () => {
    await open(reference, 'Env SFTP');
    await userEvent.type(screen.getByLabelText('Target Remote Directory *'), '/sub');
    expect(screen.queryByText(WARNING)).toBeNull();
    await save();
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]).not.toHaveProperty('secretsEnteredAgain');
    expect(JSON.parse(String(puts[0].configurationJson))).toMatchObject({ secret: 'env:PARTNER' });
  });

  it('warns when the sign-in method is saved without its password, but still saves', async () => {
    await open({ ...reference, configurationJson: reference.configurationJson.replace('env:PARTNER', '') }, 'Env SFTP');
    expect(screen.getByText(WARNING)).toBeInTheDocument();
    await save();
    expect(await screen.findByText(/^Env SFTP saved without a password, key or token/)).toBeInTheDocument();
  });

  it('does not warn while a saved password is kept, and warns after the sign-in method changes', async () => {
    await open(saved, 'Partner SFTP');
    expect(screen.queryByText(WARNING)).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('Auth Method'), 'SSH Key');
    expect(screen.getByText(WARNING)).toBeInTheDocument();
  });
});
