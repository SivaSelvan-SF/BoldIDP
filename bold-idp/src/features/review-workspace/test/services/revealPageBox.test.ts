import { afterEach, describe, expect, it, vi } from 'vitest';
import { revealPageBox } from '../../services/pageBoxReveal';

// The viewer container shows y 0..500 and x 0..400 on screen; page 1 is drawn at 100% zoom (612 units -> 612 px) at its top.
function setup(pageTop = 0) {
  const container = document.createElement('div');
  container.id = 'pdf_viewerContainer';
  const page = document.createElement('div');
  page.id = 'pdf_pageDiv_0';
  document.body.append(container, page);
  container.getBoundingClientRect = () => ({ top: 0, left: 0, bottom: 500, right: 400, width: 400, height: 500 } as DOMRect);
  page.getBoundingClientRect = () => ({ top: pageTop, left: 0, bottom: pageTop + 792, right: 612, width: 612, height: 792 } as DOMRect);
  const viewer = { element: { id: 'pdf' }, navigation: { goToPage: vi.fn() } };
  return { container, viewer };
}

afterEach(() => { document.body.innerHTML = ''; });

describe('revealPageBox', () => {
  it('does not move the page when the box is already in view', () => {
    const { container, viewer } = setup();
    expect(revealPageBox(viewer, 1, { left: 50, top: 100, width: 100, height: 20 }, 612)).toBe('visible');
    expect(container.scrollTop).toBe(0);
    expect(viewer.navigation.goToPage).not.toHaveBeenCalled();
  });

  it('scrolls just enough to show a box below the view, without jumping to the top of the page', () => {
    const { container, viewer } = setup();
    expect(revealPageBox(viewer, 1, { left: 50, top: 600, width: 100, height: 20 }, 612)).toBe('scrolled');
    expect(container.scrollTop).toBe(620 - 500 + 24);
    expect(viewer.navigation.goToPage).not.toHaveBeenCalled();
  });

  it('goes to the page only when the page is not rendered yet', () => {
    const { viewer } = setup();
    expect(revealPageBox(viewer, 3, { left: 50, top: 100, width: 100, height: 20 }, 612)).toBe('navigated');
    expect(viewer.navigation.goToPage).toHaveBeenCalledWith(3);
  });
});
