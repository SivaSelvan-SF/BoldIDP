import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { IntegrationsLayout } from './IntegrationsLayout';
import { AppRoutes } from '@/app/routing/RouteConstants';

describe('BUG-0028 watched folder hidden', () => {
  it('shows no Watched folder item in the Integrations navigation', () => {
    render(
      <MemoryRouter initialEntries={[AppRoutes.integrations]}>
        <Routes>
          <Route element={<IntegrationsLayout />}>
            <Route path={AppRoutes.integrations} element={<p>page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText(/watched folder/i)).toBeNull();
  });
});
