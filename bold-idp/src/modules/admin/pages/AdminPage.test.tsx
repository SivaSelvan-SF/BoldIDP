import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { AdminPage } from './AdminPage';

vi.mock('@/features/schema-management', () => ({
  SchemaCatalogPage: () => <section aria-label="Schema Catalog"><h1>Schema Catalog</h1></section>,
}));
vi.mock('../users/UsersPanel', () => ({ UsersPanel: () => <p>users panel</p>, formatWhen: (v: string) => v }));
vi.mock('../users/AuditPanel', () => ({ AuditPanel: () => <p>audit panel</p> }));
vi.mock('../ai/AiSettingsPanel', () => ({ AiSettingsPanel: () => <p>ai panel</p> }));

function renderAdmin(roles: string[], permissions: string[]) {
  const store = configureStore({ reducer: { auth: authSlice } });
  store.dispatch(setAuthenticatedUser({ userId: 'u1', userName: 'John', email: 'john@bold-idp.local', role: roles[0], roles, permissions, tenantId: 't', tenantName: 'T' }));
  return render(
    <Provider store={store}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/schemas" element={<><h1>Schema Catalog</h1><p>schema catalog route</p></>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

const tabs = () => screen.getAllByRole('tab').map((t) => t.textContent);

describe('AdminPage', () => {
  it('a Tenant Administrator can use Users, Roles, Audit and Schemas', () => {
    renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Schema.Manage', 'Schema.Read']);
    expect(tabs()).toEqual(['Users', 'Roles', 'Audit', 'Schemas']);
    expect(screen.getByText('users panel')).toBeInTheDocument();
  });

  it('a Schema Designer opening Admin lands on the schema catalog page without admin content', () => {
    renderAdmin(['SchemaDesigner'], ['Schema.Manage', 'Schema.Read']);
    expect(screen.getByText('schema catalog route')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Admin' })).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByText('People, access, AI and schemas for this tenant.')).toBeNull();
    expect(screen.queryByText('users panel')).toBeNull();
  });

  it('a Tenant Administrator sees the administration description', () => {
    renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Schema.Read']);
    expect(screen.getByText('People, access, AI and schemas for this tenant.')).toBeInTheDocument();
  });

  it('opens on Users again after the Admin page is left and re-entered', () => {
    const view = renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Schema.Read']);
    fireEvent.click(screen.getByRole('tab', { name: 'Schemas' }));
    expect(screen.getByRole('tab', { name: 'Schemas', selected: true })).toBeInTheDocument();
    view.unmount();
    renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Schema.Read']);
    expect(screen.getByRole('tab', { name: 'Users', selected: true })).toBeInTheDocument();
  });

  it('switches to the Roles and Audit tabs', () => {
    renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read']);
    fireEvent.click(screen.getByRole('tab', { name: 'Roles' }));
    expect(screen.getByText('Manage users and roles')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Audit' }));
    expect(screen.getByText('audit panel')).toBeInTheDocument();
  });

  it('several roles add up: Schema Designer plus Tenant Administrator shows every tab', () => {
    renderAdmin(['SchemaDesigner', 'TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Schema.Manage', 'Schema.Read']);
    expect(tabs()).toEqual(['Users', 'Roles', 'Audit', 'Schemas']);
  });

  it('Admin.Ai.Manage adds the AI tab after Audit', () => {
    renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Admin.Ai.Manage', 'Schema.Manage', 'Schema.Read']);
    expect(tabs()).toEqual(['Users', 'Roles', 'Audit', 'AI', 'Schemas']);
    fireEvent.click(screen.getByRole('tab', { name: 'AI' }));
    expect(screen.getByText('ai panel')).toBeInTheDocument();
  });

  it('a user without administration access sees no tabs and a message', () => {
    renderAdmin(['ManualReviewOperator'], ['Review.Read', 'Review.Work']);
    expect(screen.queryAllByRole('tab')).toEqual([]);
    expect(screen.getByText('You do not have access to any administration section.')).toBeInTheDocument();
  });
});
