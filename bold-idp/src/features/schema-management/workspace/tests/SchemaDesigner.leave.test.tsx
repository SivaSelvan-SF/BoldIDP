// 0001: leaving the schema editor with unsaved changes asks first, whichever way the person leaves.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeSchemaServer } from '../../test/fakeSchemaServer';


vi.mock('@syncfusion/ej2-react-buttons', () => ({
  ButtonComponent: ({ children, onClick, disabled, 'aria-label': ariaLabel }: { children?: React.ReactNode; onClick?: () => void; disabled?: boolean; 'aria-label'?: string }) => <button type="button" disabled={disabled} onClick={onClick} aria-label={ariaLabel}>{children}</button>,
  CheckBoxComponent: ({ checked, disabled, change, label, htmlAttributes, 'aria-label': ariaLabel }: { checked?: boolean; disabled?: boolean; change?: (a: { checked: boolean }) => void; label?: string; htmlAttributes?: Record<string, string>; 'aria-label'?: string }) => <label><input type="checkbox" aria-label={ariaLabel ?? htmlAttributes?.['aria-label']} checked={Boolean(checked)} disabled={disabled} onChange={(e) => change?.({ checked: e.target.checked })} />{label}</label>,
}));
vi.mock('@syncfusion/ej2-react-inputs', () => ({
  TextBoxComponent: ({ value, readonly, enabled, type, placeholder, input, change, htmlAttributes }: { value?: string; readonly?: boolean; enabled?: boolean; type?: string; placeholder?: string; input?: (a: { value: string }) => void; change?: (a: { value: string }) => void; htmlAttributes?: Record<string, string> }) => <input type={type} value={value ?? ''} readOnly={readonly} disabled={enabled === false} placeholder={placeholder} onChange={(e) => (input ?? change)?.({ value: e.target.value })} {...htmlAttributes} />,
}));
vi.mock('@syncfusion/ej2-react-dropdowns', () => ({
  DropDownListComponent: ({ dataSource, fields, value, readonly, enabled, change, htmlAttributes }: { dataSource?: Array<string | { [key: string]: string }>; fields?: { text?: string; value?: string }; value?: string; readonly?: boolean; enabled?: boolean; change?: (a: { value: string }) => void; htmlAttributes?: Record<string, string> }) => {
    const getValue = (item: string | { [key: string]: string }) => (typeof item === 'string' ? item : item[fields?.value ?? 'value']);
    const getText = (item: string | { [key: string]: string }) => (typeof item === 'string' ? item : item[fields?.text ?? 'text']);
    return <select value={value ?? ''} disabled={readonly || enabled === false} onChange={(e) => change?.({ value: e.target.value })} {...htmlAttributes}>{dataSource?.map((item) => <option key={getValue(item)} value={getValue(item)}>{getText(item)}</option>)}</select>;
  },
}));
vi.mock('@syncfusion/ej2-react-grids', async () => {
  const React = await import('react');
  type Col = { headerText?: string; template?: (row: unknown) => React.ReactNode };
  return {
    GridComponent: ({ children, dataSource }: { children?: React.ReactNode; dataSource?: unknown[] }) => {
      const cols: Col[] = [];
      React.Children.forEach(children, (c) => React.Children.forEach((c as React.ReactElement<{ children?: React.ReactNode }>).props?.children, (d) => { if (d) cols.push((d as React.ReactElement<Col>).props); }));
      return <div role="grid">{cols.map((c) => <div key={c.headerText} role="columnheader">{c.headerText}</div>)}{dataSource?.map((row, i) => <div key={i} role="row">{cols.map((c) => <div key={c.headerText} role="gridcell">{c.template?.(row)}</div>)}</div>)}</div>;
    },
    ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    ColumnDirective: () => null,
    Inject: () => null, Resize: () => null,
  };
});

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { guardAnchorClick } from '@/shared/navigation/unsavedNavigationGuard';
import { SchemaPackageWorkspacePage } from '../../pages/SchemaPackageWorkspacePage';

const dialog = () => screen.queryByRole('alertdialog', { name: 'Discard changes dialog' });

describe('leaving the schema editor', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => {
    server = installFakeSchemaServer();
    window.history.pushState({ idx: 0 }, '', '/documents');
  });
  afterEach(() => server.restore());

  async function open() {
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}>
        <BrowserRouter>
          <nav onClickCapture={guardAnchorClick}>
            <NavLink to="/admin/schemas/invoice-processing">Open schema</NavLink>
            <NavLink to="/documents">Documents</NavLink>
          </nav>
          <Routes>
            <Route path="/documents" element={<h1>Documents page</h1>} />
            <Route path="/admin/schemas/:packageId" element={<SchemaPackageWorkspacePage />} />
          </Routes>
        </BrowserRouter>
      </Provider>,
    );
    fireEvent.click(screen.getByText('Open schema'));
    await screen.findByRole('grid');
  }

  function edit() {
    fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: 'edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
  }

  it('asks before leaving through the side menu', async () => {
    await open();
    edit();

    fireEvent.click(screen.getByText('Documents'));
    expect(dialog()).toBeInTheDocument();
    expect(screen.queryByText('Documents page')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(dialog()).toBeNull();
    expect(screen.getByText('edited')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Documents'));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(await screen.findByText('Documents page')).toBeInTheDocument();
  });

  it('asks before leaving with the browser Back button', async () => {
    await open();
    edit();

    window.history.back();
    await waitFor(() => expect(dialog()).toBeInTheDocument());
    await waitFor(() => expect(window.location.pathname).toBe('/admin/schemas/invoice-processing'));
    expect(screen.getByText('edited')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    window.history.back();
    await waitFor(() => expect(dialog()).toBeInTheDocument());
    await waitFor(() => expect(window.location.pathname).toBe('/admin/schemas/invoice-processing'));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(await screen.findByText('Documents page')).toBeInTheDocument();
  });

  it('asks before the page is reloaded or closed', async () => {
    await open();
    const leaving = () => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented; };
    expect(leaving()).toBe(false);
    edit();
    expect(leaving()).toBe(true);
  });

  it('does not ask without unsaved changes', async () => {
    await open();
    window.history.back();
    expect(await screen.findByText('Documents page')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Open schema'));
    await screen.findByRole('grid');
    fireEvent.click(screen.getByText('Documents'));
    expect(await screen.findByText('Documents page')).toBeInTheDocument();
    expect(dialog()).toBeNull();
  });
});
