// BrowserRouter has no data-router blocker (useBlocker), so a page with unsaved edits registers a guard here
// and the sidebar asks it before following a link.
type Guard = (href: string) => boolean;

let activeGuard: Guard | null = null;

/** Register a guard. It returns true when it took over the navigation (e.g. is asking the user to confirm). */
export function registerNavigationGuard(guard: Guard): () => void {
  activeGuard = guard;
  return () => { if (activeGuard === guard) activeGuard = null; };
}

export function interceptNavigation(href: string): boolean {
  return activeGuard ? activeGuard(href) : false;
}

/** Click-capture handler: stops an in-app anchor click when the active guard takes over. */
export function guardAnchorClick(event: { target: EventTarget | null; preventDefault: () => void; stopPropagation: () => void; defaultPrevented?: boolean; button?: number; metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean }) {
  if (!activeGuard || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const anchor = (event.target as Element | null)?.closest?.('a[href]');
  const href = anchor?.getAttribute('href');
  if (!href || href.startsWith('#') || /^[a-z]+:/i.test(href) || anchor?.getAttribute('target') === '_blank') return;
  if (interceptNavigation(href)) {
    event.preventDefault();
    event.stopPropagation();
  }
}
