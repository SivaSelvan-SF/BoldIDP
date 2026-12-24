import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// Syncfusion's DialogComponent relocates its DOM outside React's root, so React onClick handlers inside never fire.
// A React portal keeps events delegated through React. The shell adds the modal behaviour: overlay, centring,
// internal scroll, Escape to close (when onClose is given), focus trapping and focus restore.
export function ModalShell({ label, width, children, onClose, role = 'dialog' }: { label: string; width: string; children: ReactNode; onClose?: () => void; role?: 'dialog' | 'alertdialog' }) {
  const panel = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = panel.current;
    if (node && !node.contains(document.activeElement)) (node.querySelector<HTMLElement>(FOCUSABLE) ?? node).focus();
    return () => { previous?.focus?.(); };
  }, []);

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && closeRef.current) { event.stopPropagation(); closeRef.current(); return; }
    if (event.key !== 'Tab' || !panel.current) return;
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) { event.preventDefault(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  return createPortal(
    <div className="modal-shell__overlay" onKeyDown={onKeyDown}>
      <div ref={panel} role={role} aria-modal="true" aria-label={label} tabIndex={-1} className="modal-shell__panel" style={{ '--modal-width': width } as React.CSSProperties}>
        {children}
      </div>
    </div>,
    document.body,
  );
}
