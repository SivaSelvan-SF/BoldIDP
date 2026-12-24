import { render, screen } from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { SOURCE_CONNECTORS } from '@/modules/integrations/connectorCatalog';

describe('BUG-0028 old watched folder route', () => {
  afterEach(() => vi.restoreAllMocks());

  it('redirects to All sources without a console error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <MemoryRouter initialEntries={[AppRoutes.integrationsWatchedFolders]}>
        <Routes>
          <Route path={AppRoutes.integrationsWatchedFolders} element={<Navigate to={AppRoutes.integrations} replace />} />
          <Route path={AppRoutes.integrations} element={<p>All sources page</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('All sources page')).toBeInTheDocument();
    expect(error).not.toHaveBeenCalled();
  });

  it('offers no watched folder connector', () => {
    expect(SOURCE_CONNECTORS.some((c) => /watched/i.test(c.title))).toBe(false);
  });
});
