import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardAnchorClick, registerNavigationGuard } from './unsavedNavigationGuard';

function Nav() {
  return <nav onClickCapture={guardAnchorClick}><a href="/documents" onClick={(e) => e.preventDefault()}>Documents</a><a href="https://x.test/a">External</a></nav>;
}

describe('unsaved navigation guard', () => {
  let unregister: (() => void) | undefined;
  afterEach(() => unregister?.());

  it('asks the guard instead of following an in-app link while registered', () => {
    const guard = vi.fn(() => true);
    unregister = registerNavigationGuard(guard);
    const inner = vi.fn();
    render(<div onClick={inner}><Nav /></div>);
    fireEvent.click(screen.getByText('Documents'));
    expect(guard).toHaveBeenCalledWith('/documents');
    expect(inner).not.toHaveBeenCalled();
  });

  it('ignores external links and does nothing once unregistered', () => {
    const guard = vi.fn(() => true);
    unregister = registerNavigationGuard(guard);
    render(<Nav />);
    fireEvent.click(screen.getByText('External'));
    expect(guard).not.toHaveBeenCalled();
    unregister();
    fireEvent.click(screen.getByText('Documents'));
    expect(guard).not.toHaveBeenCalled();
  });
});
