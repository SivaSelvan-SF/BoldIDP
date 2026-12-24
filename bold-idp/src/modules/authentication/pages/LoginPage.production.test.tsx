// 0001 (fault 9): a production build must not show sign-in details on the login page.
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { afterEach, expect, it, vi } from 'vitest';
import authReducer from '@/store/authSlice';
import tenantReducer from '@/store/tenantSlice';

vi.mock('@/app/providers/LocalizationProvider', () => ({ useLocalization: () => ({ t: (key: string) => key }) }));

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it.each([[false, 0], [true, 1]])('development build %s: demo sign-in details shown %i time(s)', async (dev, shown) => {
  vi.stubEnv('DEV', dev);
  vi.resetModules();
  const { LoginPage } = await import('./LoginPage');
  render(<Provider store={configureStore({ reducer: { auth: authReducer, tenant: tenantReducer } })}><MemoryRouter><LoginPage /></MemoryRouter></Provider>);

  expect(screen.queryAllByText('demo1234')).toHaveLength(shown);
  expect(screen.queryAllByText(/Demo credentials/)).toHaveLength(shown);
  expect(screen.getByLabelText('Email')).toHaveValue(dev ? 'john@bold-idp.local' : '');
});
