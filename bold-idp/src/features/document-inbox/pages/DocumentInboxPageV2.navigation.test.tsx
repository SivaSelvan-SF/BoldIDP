import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/document-repository/documentRepository.queries', () => ({
  useDocumentRepositoryInboxQuery: vi.fn(),
}));

// Models the two Syncfusion behaviours behind the crash: the Grid renders column templates as React portals into cells it
// owns, and the CheckBox moves its own <input> into a wrapper element it creates.
vi.mock('@/modules/document-repository/components/syncfusion', async () => {
  const React = await import('react');
  const { createPortal } = await import('react-dom');
  type Col = { headerText?: string; headerTemplate?: () => React.ReactNode; template?: (row: unknown) => React.ReactNode };
  const passthrough = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  return {
    ButtonComponent: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => <button type="button" onClick={onClick}>{children}</button>,
    CheckBoxComponent: (props: { 'aria-label'?: string }) => {
      const ref = React.useRef<HTMLInputElement>(null);
      React.useLayoutEffect(() => {
        const input = ref.current!;
        const wrapper = document.createElement('div');
        wrapper.className = 'e-checkbox-wrapper';
        input.parentNode!.insertBefore(wrapper, input);
        wrapper.appendChild(input);
      }, []);
      return <input ref={ref} type="checkbox" aria-label={props['aria-label']} readOnly />;
    },
    ColumnDirective: () => null,
    ColumnsDirective: passthrough,
    DropDownListComponent: () => null,
    GridComponent: ({ dataSource = [], children }: { dataSource?: unknown[]; children?: React.ReactNode }) => {
      const [cells, setCells] = React.useState<HTMLElement[] | null>(null);
      const host = React.useRef<HTMLDivElement>(null);
      const columns: Col[] = [];
      const walk = (node: React.ReactNode) => React.Children.forEach(node, (child) => {
        if (!React.isValidElement(child)) return;
        const props = child.props as Col & { children?: React.ReactNode };
        if ('headerText' in props) columns.push(props);
        if (props.children) walk(props.children);
      });
      walk(children);
      const count = columns.length * (dataSource.length + 1);
      React.useLayoutEffect(() => {
        const made = Array.from({ length: count }, () => host.current!.appendChild(document.createElement('div')));
        setCells(made);
      }, [count]);
      return (
        <div ref={host} data-testid="repository-grid">
          {cells ? columns.flatMap((col, c) => [
            col.headerTemplate ? createPortal(col.headerTemplate(), cells[c]) : null,
            ...dataSource.map((row, r) => (col.template ? createPortal(col.template(row), cells[columns.length * (r + 1) + c]) : null)),
          ]) : null}
        </div>
      );
    },
    Inject: () => null,
    Resize: () => null,
    SkeletonComponent: () => null,
    TextBoxComponent: () => null,
    DropDownButtonComponent: ({ children }: { children?: React.ReactNode }) => <button type="button">{children}</button>,
  };
});

import { useDocumentRepositoryInboxQuery } from '@/modules/document-repository/documentRepository.queries';
import { DocumentInboxPageV2 } from './DocumentInboxPageV2';

describe('DocumentInboxPageV2 navigation (AB#572584)', () => {
  it('does not crash when navigating away while documents are processing', () => {
    const row = (documentId: string, repositoryStatus: string) => ({
      documentId, displayFileName: `${documentId}.pdf`, documentType: 'Invoice', schemaName: 'Invoice', source: 'Upload',
      status: repositoryStatus, repositoryStatus, confidence: 0.9, receivedAt: '2026-10-15T08:00:00.000Z', updatedAt: '2026-10-15T08:00:00.000Z',
    });
    vi.mocked(useDocumentRepositoryInboxQuery).mockReturnValue({
      data: {
        items: [row('DOC-1', 'Processing'), row('DOC-2', 'Completed')],
        totalItems: 2, page: 1, pageSize: 10, pageCount: 1,
        metrics: { totalDocuments: 2, processingDocuments: 1, needsReviewDocuments: 0, readyDocuments: 0, completedDocuments: 1, failedDocuments: 0, averageConfidence: 90 },
      },
      isPending: false, isError: false, error: null, refetch: vi.fn(),
    } as never);

    const { unmount } = render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/repository']}>
        <Routes><Route path="/documents/repository" element={<DocumentInboxPageV2 />} /></Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );
    expect(screen.getByLabelText('Select all documents on this page')).toBeInTheDocument();

    // Leaving the page (Admin, Schema, any other tab) unmounts the grid and its template portals.
    expect(() => unmount()).not.toThrow();
  });
});
