import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SourceRowActions } from './SourceRowActions';

describe('SourceRowActions', () => {
  it('shows the main action and runs menu actions', async () => {
    const sync = vi.fn(); const pause = vi.fn(); const del = vi.fn();
    render(<SourceRowActions rowId="s1" name="Vendor invoices" main={{ text: 'Sync', ariaLabel: 'Sync Vendor invoices', onClick: sync }}
      menu={[{ key: 'pause', text: 'Pause', onSelect: pause }, { key: 'delete', text: 'Delete', onSelect: del, danger: true }]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Sync Vendor invoices' }));
    expect(sync).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'More actions for Vendor invoices' }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Pause', 'Delete']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(del).toHaveBeenCalled();
    expect(pause).not.toHaveBeenCalled();
  });
});
