import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { FormErrorSummary, isDriveRoot, isPlainHttp } from '../components/FormErrorSummary';
import { WatchedFoldersPage } from '../folders/WatchedFoldersPage';
import { SftpSourcesPage } from '../sftp/SftpSourcesPage';
import { DestinationsPage } from '../destinations/DestinationsPage';
import * as envApi from '../environment/environmentVariablesApi';

vi.mock('@syncfusion/ej2-react-dropdowns', async () => (await import('@/test/utils/syncfusionDropDownMock')).dropDownsModule);

const server = setupServer(
  http.get(/\/api\/v1\/folder-sources\/settings$/, () => HttpResponse.json({ enabled: true, allowedRoots: ['D:\\'], fileTypes: ['PDF', 'JPG', 'PNG'], maxFileSizeMb: 100 })),
  http.get(/\/api\/v1\/folder-sources$/, () => HttpResponse.json([])),
  http.get(/\/api\/v1\/sftp-sources\/settings$/, () => HttpResponse.json({ enabled: true, maxFileSizeMb: 50, fileTypes: ['PDF', 'JPG', 'PNG'] })),
  http.get(/\/api\/v1\/sftp-sources$/, () => HttpResponse.json([])),
  http.get(/\/api\/v1\/source-activity/, () => HttpResponse.json({ items: [], page: 1, pageSize: 100, total: 0 })),
  http.get(/\/api\/v1\/environment-variables/, () => HttpResponse.json([])),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
afterAll(() => server.close());

const wrap = (page: ReactNode) => render(
  <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{page}</MemoryRouter>
  </QueryClientProvider></Provider>,
);

describe('form helpers', () => {
  it('counts the fields to fix without repeating their messages', () => {
    const { rerender } = render(<FormErrorSummary count={2} visible={false} />);
    expect(screen.queryByTestId('form-error-summary')).toBeNull();
    rerender(<FormErrorSummary count={2} visible />);
    expect(screen.getByTestId('form-error-summary')).toHaveTextContent('Fix the 2 fields marked above to continue.');
    rerender(<FormErrorSummary count={1} visible />);
    expect(screen.getByTestId('form-error-summary')).toHaveTextContent('Fix the field marked above to continue.');
    rerender(<FormErrorSummary count={0} visible />);
    expect(screen.queryByTestId('form-error-summary')).toBeNull();
  });

  it('recognises whole drives and plain http addresses', () => {
    for (const p of ['C:\\', 'D:', 'd:/', '/', ' E:\\ ']) expect(isDriveRoot(p)).toBe(true);
    for (const p of ['D:\\BoldIdpIntake', '/srv/intake', '', '\\\\server\\share']) expect(isDriveRoot(p)).toBe(false);
    expect(isPlainHttp('http://erp.local/api')).toBe(true);
    expect(isPlainHttp(' HTTP://x ')).toBe(true);
    expect(isPlainHttp('https://erp.example.com')).toBe(false);
    expect(isPlainHttp(undefined)).toBe(false);
  });
});

describe('watched folder dialog notes', () => {
  it('counts the fields to fix after Save, next to the existing messages', async () => {
    wrap(<WatchedFoldersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add watched folder' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add watched folder' });
    expect(within(dialog).queryByTestId('form-error-summary')).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and start' }));
    expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument();
    expect(within(dialog).getByText('Choose the folder to watch.')).toBeInTheDocument();
    expect(within(dialog).getByTestId('form-error-summary')).toHaveTextContent('Fix the 2 fields marked above to continue.');
  });

  it('warns when the whole drive is chosen, and still allows it', async () => {
    wrap(<WatchedFoldersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add watched folder' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add watched folder' });
    const path = within(dialog).getByLabelText('Folder on the Bold IDP server *');
    await userEvent.type(path, 'D:\\BoldIdpIntake');
    expect(within(dialog).queryByTestId('wf-drive-root-note')).toBeNull();
    await userEvent.clear(path);
    await userEvent.type(path, 'D:\\');
    expect(within(dialog).getByTestId('wf-drive-root-note')).toHaveTextContent('This watches the whole drive.');
    expect(path).toHaveValue('D:\\');
  });
});

describe('SFTP dialog notes', () => {
  it('counts the fields to fix after Save', async () => {
    wrap(<SftpSourcesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add SFTP source' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add SFTP source' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByTestId('form-error-summary')).toHaveTextContent(/^Fix the \d+ fields marked above to continue\.$/);
  });
});

describe('source dialog steps', () => {
  const steps = ['1. Connect', '2. What to import', '3. After import', '4. Review'];

  it('watched folder: four steps, Next and Back, and Save opens the step with the error', async () => {
    wrap(<WatchedFoldersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add watched folder' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add watched folder' });
    expect(within(dialog).getAllByRole('tab').map((t) => t.textContent)).toEqual(steps);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(within(dialog).getByRole('tabpanel', { name: '3. After import' })).toContainElement(within(dialog).getByLabelText('Then'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back' }));
    expect(within(dialog).getByRole('tab', { name: '2. What to import' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(within(dialog).getByRole('tab', { name: '4. Review' }));
    expect(within(dialog).getByText('Folder', { selector: 'dt' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and start' }));
    expect(within(dialog).getByRole('tab', { name: '1. Connect' })).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument();
  });

  it('SFTP: four steps, and Save from Review opens Connect with the errors', async () => {
    wrap(<SftpSourcesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add SFTP source' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add SFTP source' });
    expect(within(dialog).getAllByRole('tab').map((t) => t.textContent)).toEqual(steps);
    expect(within(dialog).getByRole('tabpanel', { name: '1. Connect' })).toContainElement(within(dialog).getByLabelText('Host *'));
    expect(within(dialog).getByRole('tabpanel', { name: '2. What to import' })).toContainElement(within(dialog).getByLabelText('Source folder *'));
    await userEvent.click(within(dialog).getByRole('tab', { name: '4. Review' }));
    expect(within(dialog).queryByRole('button', { name: 'Next' })).toBeNull();
    expect(within(dialog).getByText('Server', { selector: 'dt' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByRole('tab', { name: '1. Connect' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('destination wizard notes', () => {
  const openWizard = async (kind: string) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
    vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
    wrap(<DestinationsPage />);
    await userEvent.click(screen.getByRole('button', { name: `Add ${kind}` }));
  };

  it('warns about a plain http endpoint and keeps it allowed', async () => {
    await openWizard('REST API');
    const url = screen.getByLabelText('Endpoint URL *');
    await userEvent.type(url, 'https://erp.example.com/in');
    expect(screen.queryByTestId('dw-url-http-note')).toBeNull();
    await userEvent.clear(url);
    await userEvent.type(url, 'http://erp.local/in');
    expect(screen.getByTestId('dw-url-http-note')).toHaveTextContent('without encryption');
    expect(url).toHaveValue('http://erp.local/in');
  });

  it('explains what Trust server certificate turns off', async () => {
    await openWizard('Database');
    const trust = screen.getByRole('checkbox', { name: /Trust server certificate/ });
    expect(screen.queryByTestId('dw-trust-cert-note')).toBeNull();
    await userEvent.click(trust);
    expect(trust).toBeChecked();
    expect(screen.getByTestId('dw-trust-cert-note')).toHaveTextContent("The server's identity is not checked.");
  });
});
