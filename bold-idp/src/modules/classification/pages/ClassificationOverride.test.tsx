// 0001 (fault 13): changing the type failed with a server error because the reason was never asked for.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';

vi.mock('@/services/apiClient', async (original) => ({ ...(await original<object>()), requestJson: vi.fn() }));
vi.mock('@/modules/processing-status/processingStatus.service', () => ({ getProcessingStatus: vi.fn(async () => ({ documentStatus: 'ReviewRequired', currentStage: 'Review', progress: 100 })) }));
vi.mock('@syncfusion/ej2-react-progressbar', () => ({ ProgressBarComponent: () => null }));
vi.mock('@syncfusion/ej2-react-dropdowns', async () => (await import('@/test/utils/syncfusionDropDownMock')).dropDownsModule);

import { ApiError, requestJson } from '@/services/apiClient';
import { ClassificationViewerPage } from './ClassificationViewerPage';

const result = {
  documentId: 'D1', documentName: 'a.pdf', documentType: 'Invoice', confidence: 91, classificationModel: 'm', classificationVersion: '1', classificationStatus: 'Classified',
  classifiedAt: '2026-12-01T10:00:00.000Z', allowOverride: true, candidateClasses: ['Purchase Order', 'Invoice'],
};
const posts = () => vi.mocked(requestJson).mock.calls.filter(([, init]) => init?.method === 'POST');
let answer: () => Promise<unknown>;

beforeEach(() => {
  answer = async () => ({ ...result, documentType: 'Purchase Order' });
  vi.mocked(requestJson).mockReset().mockImplementation((_url, init) => (init?.method === 'POST' ? answer() : Promise.resolve(result)) as never);
});

async function open() {
  const store = configureStore({ reducer: { auth: authSlice } });
  store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'U', email: 'u@e.com', role: 'TenantAdmin', tenantId: 't', tenantName: 'T', permissions: ['Documents.Classify'] } as never));
  render(
    <Provider store={store}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={['/processing/classification/D1']}>
      <Routes><Route path="/processing/classification/:documentId" element={<ClassificationViewerPage />} /></Routes>
    </MemoryRouter></QueryClientProvider></Provider>,
  );
  return await screen.findByRole('button', { name: 'Apply Override' });
}

describe('changing the document type', () => {
  it('asks for a reason and sends it', async () => {
    const apply = await open();
    expect(apply).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Reason for the change'), { target: { value: '  Wrong type  ' } });
    await waitFor(() => expect(apply).toBeEnabled());
    fireEvent.click(apply);

    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(JSON.parse(String(posts()[0][1]?.body))).toEqual({ documentType: 'Purchase Order', reason: 'Wrong type' });
    expect(await screen.findByRole('status')).toHaveTextContent('Type changed to Purchase Order. The document is matched again and gets a new review.');
  });

  it('shows why the server refused the change', async () => {
    answer = () => Promise.reject(new ApiError('The type can only be changed while the document is in review.', 409, []));
    const apply = await open();
    fireEvent.change(screen.getByLabelText('Reason for the change'), { target: { value: 'Wrong type' } });
    await waitFor(() => expect(apply).toBeEnabled());
    fireEvent.click(apply);
    expect(await screen.findByRole('alert')).toHaveTextContent('The type can only be changed while the document is in review.');
  });
});
