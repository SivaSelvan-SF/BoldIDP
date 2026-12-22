import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/** Opens a source row's "⋯" menu and chooses an action, for example chooseRowAction('Vendor invoices', 'Pause'). */
export async function chooseRowAction(sourceName: string, action: string) {
  await userEvent.click(await screen.findByRole('button', { name: `More actions for ${sourceName}` }));
  await userEvent.click(await screen.findByRole('menuitem', { name: action }));
}
