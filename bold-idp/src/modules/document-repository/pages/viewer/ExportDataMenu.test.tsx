import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RepositoryApi } from '@/services/document.service';
import { ExportDataMenu } from './ExportDataMenu';

describe('ExportDataMenu', () => {
  afterEach(() => vi.restoreAllMocks());

  it('offers JSON, XML, CSV and Excel and downloads the chosen format', async () => {
    const exportData = vi.spyOn(RepositoryApi, 'exportDocumentData').mockResolvedValue();
    render(<ExportDataMenu documentId="doc-1" fileName="invoice-7.pdf" />);
    await userEvent.click(screen.getByRole('button', { name: /Export Data/ }));
    expect((await screen.findAllByRole('menuitem')).map((m) => m.textContent?.split(' – ')[0])).toEqual(['JSON', 'XML', 'CSV', 'Excel']);
    await userEvent.click(await screen.findByRole('menuitem', { name: /Excel/ }));
    expect(exportData).toHaveBeenCalledWith('doc-1', 'xlsx', 'invoice-7');
    await waitFor(() => expect(screen.getByRole('button', { name: /Export Data/ })).toHaveAttribute('aria-expanded', 'false'));
  });

  it('shows why an export failed', async () => {
    vi.spyOn(RepositoryApi, 'exportDocumentData').mockRejectedValue(new Error('This document has no data to export yet.'));
    render(<ExportDataMenu documentId="doc-1" fileName="a.pdf" />);
    await userEvent.click(screen.getByRole('button', { name: /Export Data/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /JSON/ }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('no data to export yet'));
  });

  it('closes on Escape and is disabled without data', async () => {
    const { rerender } = render(<ExportDataMenu documentId="doc-1" fileName="a.pdf" />);
    await userEvent.click(screen.getByRole('button', { name: /Export Data/ }));
    const [first] = await screen.findAllByRole('menuitem');
    fireEvent.keyDown(first.closest('ul') ?? first, { key: 'Escape', code: 'Escape', keyCode: 27 });
    // Syncfusion keeps the closed popup in the page; the button reports it closed.
    await waitFor(() => expect(screen.getByRole('button', { name: /Export Data/ })).toHaveAttribute('aria-expanded', 'false'));
    rerender(<ExportDataMenu documentId="doc-1" fileName="a.pdf" disabled />);
    expect(screen.getByRole('button', { name: /Export Data/ })).toBeDisabled();
  });
});
