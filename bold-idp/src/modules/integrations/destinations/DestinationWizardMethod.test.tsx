import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { DestinationWizard } from './DestinationWizard';
import * as envApi from '../environment/environmentVariablesApi';

vi.mock('@syncfusion/ej2-react-dropdowns', async () => (await import('@/test/utils/syncfusionDropDownMock')).dropDownsModule);

describe('REST API destination HTTP method', () => {
  it('offers POST only', () => {
    vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DestinationWizard kind="REST API" initialName="Erp" initialConfig={{ url: 'https://api.example.com' }} onCancel={() => {}} onSave={async () => {}} />
      </QueryClientProvider>,
    );
    const options = Array.from((screen.getByLabelText('HTTP Method') as HTMLSelectElement).options).map((o) => o.value);
    expect(options).toEqual(['POST']);
  });
});
