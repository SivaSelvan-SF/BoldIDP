import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppErrorBoundary } from './AppErrorBoundary';

function Broken(): JSX.Element {
  throw new Error('boom');
}

describe('AppErrorBoundary', () => {
  it('shows a recoverable message instead of a blank page when a page throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<AppErrorBoundary><Broken /></AppErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    spy.mockRestore();
  });

  it('renders its children when nothing fails', () => {
    render(<AppErrorBoundary><p>Fine</p></AppErrorBoundary>);
    expect(screen.getByText('Fine')).toBeInTheDocument();
  });
});
