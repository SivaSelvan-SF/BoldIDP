// Grid text that does not fit is cut off with an ellipsis (app-overrides.css). This gives the cut-off element a tooltip with
// its full text, on hover. The tooltip is set only while the text is cut off, so text that fits has none. One listener on
// the document covers every grid, including cells and headers Syncfusion draws again later.

const HEADER_CELL = '.e-grid .e-headercell';
const AUTO_TITLE = 'data-auto-title';

/** Sets or removes the `title` of the header cell that contains `target`, depending on whether its label is cut off. */
export function syncHeaderTitle(target: EventTarget | null): void {
  const cell = (target as Element | null)?.closest?.(HEADER_CELL);
  const text = cell?.querySelector<HTMLElement>('.e-headertext');
  if (!cell || !text) return;
  const label = text.textContent?.trim() ?? '';
  if (label && text.scrollWidth > text.clientWidth) cell.setAttribute('title', label);
  else cell.removeAttribute('title');
}

/**
 * Walks from `target` up to its grid and, for every element that ends its text with an ellipsis (cells, badges, pills),
 * sets the full text as its `title` while the text is cut off. A title this code set is removed once the text fits.
 */
export function syncBodyTitles(target: EventTarget | null): void {
  let el = (target as Element | null) ?? null;
  if (!el?.closest?.('.e-grid')) return;
  while (el && !el.classList.contains('e-grid')) {
    if (el instanceof HTMLElement && getComputedStyle(el).textOverflow === 'ellipsis') {
      const label = el.textContent?.trim() ?? '';
      if (label && el.scrollWidth > el.clientWidth) {
        el.setAttribute('title', label);
        el.setAttribute(AUTO_TITLE, '');
      } else if (el.hasAttribute(AUTO_TITLE)) {
        el.removeAttribute('title');
        el.removeAttribute(AUTO_TITLE);
      }
    }
    el = el.parentElement;
  }
}

let installed = false;

export function installGridHeaderTitles(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener('mouseover', (event) => {
    syncHeaderTitle(event.target);
    syncBodyTitles(event.target);
  });
}
