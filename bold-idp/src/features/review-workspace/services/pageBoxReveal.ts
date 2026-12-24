import { navigateToPage } from './DocumentNavigationService';

/** A field's box in page units at 100% zoom (the units of the viewer's page sizes and annotation bounds). */
export type PageBox = { left: number; top: number; width: number; height: number };

const VISIBLE_MARGIN = 24;

/**
 * Brings a field's box into view in a Syncfusion PDF viewer without moving the page when the box is already visible.
 * - box fully visible: nothing moves; returns 'visible'
 * - its page is rendered but the box is (partly) out of view: scrolls just enough to show it; returns 'scrolled'
 * - its page is not rendered yet (the viewer renders pages lazily): goes to the page; returns 'navigated', so the caller can
 *   try again once the page has rendered
 * Going to the page always scrolls to the top of the page, which is why it is only the last resort.
 */
export function revealPageBox(viewer: any, pageNumber: number, box: PageBox, pageWidth: number): 'visible' | 'scrolled' | 'navigated' | 'unavailable' {
  const id = viewer?.element?.id;
  const container = id ? document.getElementById(`${id}_viewerContainer`) : null;
  const page = id ? document.getElementById(`${id}_pageDiv_${pageNumber - 1}`) : null;
  if (!container || !page || !(pageWidth > 0)) return navigateToPage(viewer, pageNumber) ? 'navigated' : 'unavailable';

  const pageRect = page.getBoundingClientRect();
  if (pageRect.width <= 0) return navigateToPage(viewer, pageNumber) ? 'navigated' : 'unavailable';
  const scale = pageRect.width / pageWidth;
  const view = container.getBoundingClientRect();
  const top = pageRect.top + box.top * scale;
  const left = pageRect.left + box.left * scale;
  const bottom = top + box.height * scale;
  const right = left + box.width * scale;

  const inView = top >= view.top && bottom <= view.bottom && left >= view.left && right <= view.right;
  if (inView) return 'visible';

  // Scroll by the smallest amount that shows the box, with a margin; a box taller or wider than the view is aligned to its start.
  let dy = 0;
  if (top < view.top || bottom - top > view.height) dy = top - view.top - VISIBLE_MARGIN;
  else if (bottom > view.bottom) dy = bottom - view.bottom + VISIBLE_MARGIN;
  let dx = 0;
  if (left < view.left || right - left > view.width) dx = left - view.left - VISIBLE_MARGIN;
  else if (right > view.right) dx = right - view.right + VISIBLE_MARGIN;
  container.scrollTop += dy;
  container.scrollLeft += dx;
  return 'scrolled';
}
