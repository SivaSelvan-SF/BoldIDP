// BrowserRouter has no data-router blocker (useBlocker), so a page with unsaved edits registers a guard here
// and the sidebar asks it before following a link.
type Guard = (href: string) => boolean;

let activeGuard: Guard | null = null;
let heldAnchor: HTMLElement | null = null;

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
    heldAnchor = anchor as HTMLElement;
    event.preventDefault();
    event.stopPropagation();
  }
}

/** Follows the link the guard stopped last, without asking again. Needs no router, so any component can use it. */
export function followHeldLink(): void {
  const anchor = heldAnchor;
  const guard = activeGuard;
  heldAnchor = null;
  activeGuard = null;
  anchor?.click();
  // The page usually unmounts and unregisters itself; a link to the page that is already open leaves the guard in place.
  if (!activeGuard) activeGuard = guard;
}

const historyPosition = () => (window.history.state as { idx?: number } | null)?.idx;
let historyGuard: { here: number | undefined; ask: (leave: () => void) => void } | null = null;
let undoingStep = false;

/**
 * Asks before the browser's Back and Forward buttons leave the page. The step is undone first, so the page stays as it is while the
 * person decides; `leave` repeats it.
 */
export function registerHistoryGuard(ask: (leave: () => void) => void): () => void {
  const guard = { here: historyPosition(), ask };
  historyGuard = guard;
  return () => { if (historyGuard === guard) historyGuard = null; };
}

function onPopState(event: PopStateEvent) {
  if (undoingStep) {
    undoingStep = false;
    event.stopImmediatePropagation();
    return;
  }
  const there = historyPosition();
  if (!historyGuard || historyGuard.here === undefined || there === undefined || there === historyGuard.here) return;
  const steps = there - historyGuard.here;
  event.stopImmediatePropagation();
  undoingStep = true;
  window.history.go(-steps);
  historyGuard.ask(() => { historyGuard = null; window.history.go(steps); });
}

// Added when this file loads with the app, before the router is rendered and adds its own listener: browsers call the listeners of the
// window in the order they were added, and once the router has seen the step the page is gone.
window.addEventListener('popstate', onPopState);
