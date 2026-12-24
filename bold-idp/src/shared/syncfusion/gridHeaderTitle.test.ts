import { describe, expect, it } from 'vitest';
import { syncBodyTitles, syncHeaderTitle } from './gridHeaderTitle';

function bodyCell(label: string, widths: { scroll: number; client: number }) {
  document.body.innerHTML = `<div class="e-grid"><table><tr><td class="e-rowcell" style="text-overflow: ellipsis"><span class="badge">${label}</span></td></tr></table></div>`;
  const cell = document.querySelector('.e-rowcell') as HTMLElement;
  Object.defineProperty(cell, 'scrollWidth', { value: widths.scroll, configurable: true });
  Object.defineProperty(cell, 'clientWidth', { value: widths.client, configurable: true });
  return { cell, badge: document.querySelector('.badge') as HTMLElement };
}

describe('syncBodyTitles', () => {
  it('sets the full text as the title of a cut-off cell, from an element inside it', () => {
    const { cell, badge } = bodyCell('Contoso Pty Ltd Master Services Agreement', { scroll: 300, client: 120 });
    syncBodyTitles(badge);
    expect(cell.getAttribute('title')).toBe('Contoso Pty Ltd Master Services Agreement');
  });

  it('removes a title it set once the text fits', () => {
    const { cell, badge } = bodyCell('Contoso', { scroll: 300, client: 120 });
    syncBodyTitles(badge);
    Object.defineProperty(cell, 'scrollWidth', { value: 60, configurable: true });
    syncBodyTitles(badge);
    expect(cell.hasAttribute('title')).toBe(false);
  });

  it('ignores text outside a grid', () => {
    document.body.innerHTML = '<div><span id="s" style="text-overflow: ellipsis">text</span></div>';
    const span = document.getElementById('s') as HTMLElement;
    syncBodyTitles(span);
    expect(span.hasAttribute('title')).toBe(false);
  });
});

function headerCell(label: string, widths: { scroll: number; client: number }) {
  document.body.innerHTML = `<div class="e-grid"><table><tr><th class="e-headercell"><div class="e-headercelldiv"><span class="e-headertext">${label}</span></div></th></tr></table></div>`;
  const text = document.querySelector('.e-headertext') as HTMLElement;
  Object.defineProperty(text, 'scrollWidth', { value: widths.scroll, configurable: true });
  Object.defineProperty(text, 'clientWidth', { value: widths.client, configurable: true });
  return { cell: document.querySelector('.e-headercell') as HTMLElement, text };
}

describe('syncHeaderTitle', () => {
  it('sets the full label as the title when the label is cut off', () => {
    const { cell, text } = headerCell('Classification Confidence', { scroll: 180, client: 90 });
    syncHeaderTitle(text);
    expect(cell.getAttribute('title')).toBe('Classification Confidence');
  });

  it('leaves no title when the label fits, and removes a title that is no longer needed', () => {
    const { cell, text } = headerCell('Type', { scroll: 40, client: 90 });
    cell.setAttribute('title', 'Type');
    syncHeaderTitle(text);
    expect(cell.hasAttribute('title')).toBe(false);
  });

  it('ignores elements that are not inside a grid header', () => {
    document.body.innerHTML = '<p id="x">text</p>';
    expect(() => syncHeaderTitle(document.getElementById('x'))).not.toThrow();
  });
});
