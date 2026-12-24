// Work item 0001: blank rows. A cell template that is a new function on every render makes the grid clear and refill every cell each
// time; when rows are redrawn in between, they stay empty. So the templates must stay the same functions, and still follow the page.
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';

const templates = new Map<string, Set<unknown>>();
let gridRenders = 0;

vi.mock('@/modules/document-repository/components/syncfusion', async () => {
  const React = await import('react');
  type Column = { headerText?: string; template?: React.ElementType; headerTemplate?: React.ElementType };
  const keep = (key: string, value: unknown) => { if (value) templates.set(key, (templates.get(key) ?? new Set()).add(value)); };
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const ColumnsDirective = Pass;
  // Like the real grid: each template is used as a React component that gets the row as props.
  const GridComponent = ({ dataSource = [], children }: { dataSource?: Array<{ documentId: string }>; children?: React.ReactNode }) => {
    gridRenders += 1;
    const holder = React.Children.toArray(children).find((c) => React.isValidElement(c) && c.type === ColumnsDirective) as React.ReactElement<{ children: React.ReactNode }>;
    const columns = React.Children.toArray(holder.props.children).filter(React.isValidElement).map((c) => (c as React.ReactElement<Column>).props);
    columns.forEach((c) => { keep(`${c.headerText} cell`, c.template); keep(`${c.headerText} header`, c.headerTemplate); });
    return (
      <div>
        {columns.map((c, i) => (c.headerTemplate ? <c.headerTemplate key={i} /> : null))}
        {dataSource.map((row) => <div key={row.documentId} data-testid="row">{columns.map((c, i) => (c.template ? <c.template key={i} {...row} /> : null))}</div>)}
      </div>
    );
  };
  return {
    ButtonComponent: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => <button type="button" onClick={onClick}>{children}</button>,
    CheckBoxComponent: ({ checked, change, 'aria-label': label }: { checked?: boolean; change?: (e: { checked: boolean }) => void; 'aria-label'?: string }) => (
      <input type="checkbox" aria-label={label} checked={!!checked} onChange={(e) => change?.({ checked: e.target.checked })} />),
    ColumnDirective: () => null, ColumnsDirective, GridComponent,
    DropDownListComponent: () => <select />,
    DropDownButtonComponent: ({ children }: { children?: React.ReactNode }) => <button type="button">{children}</button>,
    Inject: () => null, Page: () => null, Resize: () => null, Selection: () => null, Toolbar: () => null,
    SkeletonComponent: () => <div />, TextBoxComponent: () => <input />, ProgressBarComponent: () => <progress />,
  };
});
vi.mock('@/modules/document-repository/documentRepository.inbox.service', async (orig) => ({
  ...(await orig<object>()),
  fetchRepositorySource: vi.fn(async () => ({
    inReview: { ids: new Set<string>(), names: new Set<string>() },
    response: { items: ['a', 'b'].map((id) => ({
      documentId: id, displayFileName: `${id}.png`, documentType: 'Invoice', schemaName: 'Invoice', source: 'Web upload', documentStatus: 'Completed', repositoryStatus: 'Completed',
      confidence: 1, receivedAt: '2026-12-22T00:00:00Z', updatedAt: '2026-12-22T00:00:00Z',
      export: { status: 'PartlyExported', delivered: 1, failed: 1, paused: 0, sending: 0, total: 2, exportId: 'x', canRetry: true },
    })) },
  })),
}));

import { store } from '@/store';
import { setAuthenticatedUser } from '@/store/authSlice';
import { DocumentInboxPageV2 } from './DocumentInboxPageV2';

function open(permissions: string[]) {
  store.dispatch(setAuthenticatedUser({ userId: 'u1', userName: 'John', email: 'j@x', role: 'TenantAdmin', tenantId: 't1', tenantName: 'T', permissions } as never));
  const tree = () => (
    <Provider store={store}><QueryClientProvider client={client}><MemoryRouter initialEntries={['/documents/repository']}><DocumentInboxPageV2 /></MemoryRouter></QueryClientProvider></Provider>
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(tree());
}

describe('Documents grid cells', () => {
  beforeEach(() => { templates.clear(); gridRenders = 0; });

  it('keep the same template functions on every render, and the selection still shows in the cells', async () => {
    open(['Documents.Read', 'Documents.Upload', 'Documents.Classify', 'Review.Read', 'Review.Manage']);
    await screen.findAllByTestId('row');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select a.png' }));
    expect(screen.getByRole('checkbox', { name: 'Select a.png' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Select b.png' })).not.toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all documents on this page' }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Select b.png' })).toBeChecked());
    expect(gridRenders).toBeGreaterThan(1);
    expect(templates.size).toBeGreaterThan(9);
    expect([...templates].filter(([, functions]) => functions.size > 1).map(([column]) => column)).toEqual([]);
  });

  it('follow the permissions of the person', async () => {
    open(['Documents.Read', 'Documents.Classify']);
    await screen.findAllByTestId('row');
    expect(screen.getAllByText('1 failed')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Retry Export' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /View export details/ })).not.toBeInTheDocument();
    act(() => { store.dispatch(setAuthenticatedUser({ userId: 'u1', userName: 'John', email: 'j@x', role: 'TenantAdmin', tenantId: 't1', tenantName: 'T', permissions: ['Documents.Read', 'Documents.Classify', 'Review.Read', 'Review.Manage'] } as never)); });
    expect(await screen.findAllByRole('button', { name: 'Retry Export' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /View export details/ })).toHaveLength(2);
  });
});
