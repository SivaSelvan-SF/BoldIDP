import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { AdminPage } from './AdminPage';

vi.mock('@/features/schema-management', () => ({
  SchemaCatalogPage: () => <section aria-label="Schema Catalog"><h1>Schema Catalog</h1></section>,
  hasSchemaManagementAccess: (role?: string | null) => role === 'TenantAdmin' || role === 'SchemaDesigner',
}));

function renderAdmin(role: string = 'TenantAdmin') {
  const store = configureStore({ reducer: { auth: authSlice } });
  store.dispatch(setAuthenticatedUser({ userId: 'u1', userName: 'John', email: 'john@bold-idp.local', role, tenantId: 't', tenantName: 'T' } as never));
  return render(<Provider store={store}><MemoryRouter><AdminPage /></MemoryRouter></Provider>);
}

describe('AdminPage', () => {
  it('shows only the Users and Schemas tabs for schema administrators', () => {
    renderAdmin();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Users', 'Schemas']);
  });

  it('hides the Schemas tab when the user is not authorized for schema administration', () => {
    renderAdmin('DocumentProcessor');
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Users']);
  });

  it('lists the signed-in user instead of sample users, with no New user button', () => {
    renderAdmin();
    expect(screen.getByText('John')).toBeInTheDocument();
    expect(screen.getByText('john@bold-idp.local')).toBeInTheDocument();
    expect(screen.getByText('Tenant Administrator')).toBeInTheDocument();
    expect(screen.queryByText('Asha Verma')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New user' })).toBeNull();
  });

  it('shows the schema catalog directly on the Schemas tab', () => {
    renderAdmin();
    fireEvent.click(screen.getByRole('tab', { name: 'Schemas' }));
    expect(screen.getByRole('heading', { name: 'Schema Catalog' })).toBeInTheDocument();
  });
});
