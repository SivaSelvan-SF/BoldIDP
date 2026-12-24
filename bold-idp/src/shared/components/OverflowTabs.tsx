import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

interface HiddenTab {
  key: string;
  label: string;
  selected: boolean;
  element: HTMLElement;
}

interface OverflowTabsProps {
  /** Class names of the tab row, for example "tabs" or "tabs int-route-tabs". */
  className?: string;
  'aria-label'?: string;
  children: ReactNode;
}

/**
 * A horizontal tab row that behaves like the Documents status tabs: the tabs stay in one row, the ones that do not fit
 * move into a "..." menu at the right, and the selected tab always stays in the row. The tabs themselves (buttons or
 * links with role="tab") are written by the caller; this component only measures them, hides the ones that do not fit
 * (data-tab-overflow) and lists those in the menu. Choosing a menu item clicks the real tab.
 */
export function OverflowTabs({ className = 'tabs', children, ...rest }: OverflowTabsProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<HiddenTab[]>([]);
  const [open, setOpen] = useState(false);
  const menuId = useId();

  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    const list = listRef.current;
    if (!wrap || !list) return;
    const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'));
    tabs.forEach((tab) => { delete tab.dataset.tabOverflow; });
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    const widths = tabs.map((tab) => tab.getBoundingClientRect().width + gap);
    const total = widths.reduce((sum, width) => sum + width, 0);
    let hide = new Set<number>();
    if (total - gap > wrap.clientWidth) {
      const room = wrap.clientWidth - 48; // space for the "..." button
      const selected = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
      const keep = new Set<number>();
      let used = 0;
      if (selected >= 0) { keep.add(selected); used += widths[selected]; }
      for (let i = 0; i < tabs.length; i += 1) {
        if (keep.has(i)) continue;
        if (used + widths[i] > room) break;
        keep.add(i);
        used += widths[i];
      }
      if (keep.size === 0 && tabs.length > 0) keep.add(0);
      hide = new Set(tabs.map((_, i) => i).filter((i) => !keep.has(i)));
    }
    tabs.forEach((tab, i) => { if (hide.has(i)) tab.dataset.tabOverflow = 'true'; });
    const next = tabs.flatMap((tab, i) => (hide.has(i)
      ? [{ key: `${i}-${tab.textContent ?? ''}`, label: (tab.textContent ?? '').trim(), selected: tab.getAttribute('aria-selected') === 'true', element: tab }]
      : []));
    setHidden((prev) => (prev.length === next.length && prev.every((p, i) => p.key === next[i].key && p.element === next[i].element) ? prev : next));
  }, []);

  useLayoutEffect(() => {
    measure();
    const wrap = wrapRef.current;
    const list = listRef.current;
    if (!wrap || !list) return undefined;
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    resize?.observe(wrap);
    const mutation = new MutationObserver(measure);
    mutation.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected'], characterData: true });
    return () => { resize?.disconnect(); mutation.disconnect(); };
  }, [measure]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: MouseEvent) => { if (!wrapRef.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      wrapRef.current?.querySelector<HTMLElement>('.tabs-overflow__more')?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className="tabs-overflow" ref={wrapRef}>
      <div className={className} role="tablist" aria-label={rest['aria-label']} ref={listRef}>{children}</div>
      {hidden.length > 0 ? (
        <div className="tabs-overflow__more-wrap">
          <button type="button" className="tabs-overflow__more" aria-label="More tabs" aria-haspopup="true" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen((value) => !value)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
              <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
            </svg>
          </button>
          {open ? (
            <div className="tabs-overflow__menu" id={menuId} role="group" aria-label="More tabs">
              {hidden.map((tab) => (
                <button key={tab.key} type="button" className="tabs-overflow__item" aria-pressed={tab.selected} onClick={() => { setOpen(false); tab.element.click(); }}>
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
