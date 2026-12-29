import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer, { setAuthenticatedUser } from '@/store/authSlice';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/document.service', () => ({
  getDashboardDocuments: vi.fn(),
  subscribeToDocumentRepositoryChanges: vi.fn(() => () => undefined),
}));

import { getDashboardDocuments } from '@/services/document.service';
import { DashboardPage } from './DashboardPage';

beforeEach(() => vi.mocked(getDashboardDocuments).mockReset());

const renderPage = (userName?: string) => {
  const store = configureStore({ reducer: { auth: authReducer } });
  if (userName) store.dispatch(setAuthenticatedUser({ userId: 'u', userName, email: 'a@b.c', role: 'Reviewer', tenantId: 't', tenantName: 'T' }));
  return render(<Provider store={store}><MemoryRouter><DashboardPage /></MemoryRouter></Provider>);
};

describe('Dashboard error retry', () => {
  it('shows the error, then reloads the documents when Try again is clicked', async () => {
    vi.mocked(getDashboardDocuments)
      .mockRejectedValueOnce(new Error('Server down'))
      .mockResolvedValueOnce([]);
    renderPage();

    expect(await screen.findByText('Dashboard unavailable')).toBeInTheDocument();
    expect(screen.getByText('Server down')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(/Pipeline right now/)).toBeInTheDocument();
    expect(screen.queryByText('Dashboard unavailable')).toBeNull();
    expect(getDashboardDocuments).toHaveBeenCalledTimes(2);
  });

  it('greets the signed-in user, not the demo account', async () => {
    vi.mocked(getDashboardDocuments).mockResolvedValue([]);
    renderPage('Asha Verma');
    expect(await screen.findByRole('heading', { name: 'Welcome, Asha Verma' })).toBeInTheDocument();
  });
  it('shows a plain greeting when no name is available', async () => {
    vi.mocked(getDashboardDocuments).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Welcome' })).toBeInTheDocument();
  });
});
