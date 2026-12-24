import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SidebarComponent } from '@syncfusion/ej2-react-navigations';
import { useDocumentHistory } from '../hooks/useDocumentHistory';
import { exportHistoryCsv, exportHistoryJson } from '../services/historyApi';
import { DEFAULT_HISTORY_FILTERS, type DocumentHistoryEvent, type HistoryFilterState } from '../types/HistoryModels';
import { formatHistoryDate, matchesSearch } from '../utils/historyUtils';
import { HistoryHeader } from './HistoryHeader';
import { HistoryFilters } from './HistoryFilters';
import { HistoryTimeline } from './HistoryTimeline';
import { HistorySummary } from './HistorySummary';

const isMobile = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(max-width: 640px)').matches);
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';

/**
 * The one History UI for every module (Repository, Review Queue, Review Workspace, Viewer).
 * The parent owns `open`/`onClose`; this component keeps no open state.
 */
export function DocumentHistoryPanel({ documentId, open, onClose, lifecycleStage, fallbackEvents }: {
  documentId: string;
  open: boolean;
  onClose: () => void;
  lifecycleStage?: string;
  /** Used only when the history endpoint is unavailable. */
  fallbackEvents?: DocumentHistoryEvent[];
}) {
  const { pathname } = useLocation();
  const [filters, setFilters] = useState<HistoryFilterState>(DEFAULT_HISTORY_FILTERS);
  const history = useDocumentHistory(documentId, filters, open);
  const opener = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const refocusTimer = useRef<number | undefined>(undefined);

  useEffect(() => { setFilters(DEFAULT_HISTORY_FILTERS); }, [documentId]);
  const lastLocation = useRef({ pathname, documentId });
  useEffect(() => {
    // Close only when the route/document actually changed. A "first run" flag is unsafe: React StrictMode
    // re-runs effects on mount and would close a panel that was mounted already open.
    const previous = lastLocation.current;
    lastLocation.current = { pathname, documentId };
    if (previous.pathname === pathname && previous.documentId === documentId) return;
    if (open) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, documentId]);

  // Close on a real click on the backdrop only. The sidebar's built-in outside-click closing is off because
  // dropdown / date-range / export popups render in document.body (outside the sidebar) and would close it.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Element | null;
      if (target?.closest?.('.e-sidebar-overlay')) onClose();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    window.clearTimeout(refocusTimer.current);
    opener.current = document.activeElement;
    const root = () => document.getElementById('shared-history-sidebar');
    // The Syncfusion sidebar renders its content a moment after opening on the first load, so retry for a short while.
    let tries = 0;
    const focusTimer = window.setInterval(() => {
      const first = root()?.querySelector<HTMLElement>('button');
      if (first) first.focus();
      if (root()?.contains(document.activeElement)) window.clearInterval(focusTimer);
      else if (++tries > 100) window.clearInterval(focusTimer);
    }, 50);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (document.querySelector('.e-popup-open')) return; // close the open dropdown / menu first
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const nodes = Array.from(root()?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (!root()?.contains(active)) { event.preventDefault(); first.focus(); }
      else if (event.shiftKey && active === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(focusTimer);
      document.removeEventListener('keydown', onKey);
      const target = opener.current as HTMLElement | null;
      target?.focus?.();
      // The PDF viewer can take focus back right after the drawer closes, so focus the opener again once it settles.
      refocusTimer.current = window.setTimeout(() => target?.focus?.(), 150);
    };
  }, [open]);

  const usingFallback = history.isError && Boolean(fallbackEvents?.length);
  const baseline = usingFallback ? (fallbackEvents as DocumentHistoryEvent[]) : history.allEvents;
  const scoped = usingFallback ? baseline : history.events;
  const visible = useMemo(() => scoped.filter((e) => matchesSearch(e, filters.search)), [scoped, filters.search]);
  const users = useMemo(() => Array.from(new Set(baseline.map((e) => e.performedBy))).sort(), [baseline]);
  const eventTypes = useMemo(() => Array.from(new Set(baseline.map((e) => e.eventType))).sort(), [baseline]);
  const serverFilters = { category: filters.category, performedBy: filters.performedBy, eventType: filters.eventType, from: filters.from, to: filters.to };

  if (!open) return null;
  return (
    <SidebarComponent
      id="shared-history-sidebar"
      className="history-sidebar history-panel"
      position="Right"
      type="Over"
      width={isMobile() ? '100%' : '520px'}
      isOpen
      showBackdrop
      closeOnDocumentClick={false}
      enableGestures={false}
      close={onClose}
    >
      <div className="history-sidebar__panel history-panel__inner" role="dialog" aria-modal="true" aria-labelledby="history-panel-title">
        <HistoryHeader
          total={baseline.length}
          lastUpdated={formatHistoryDate(baseline[0]?.timestamp)}
          onClose={onClose}
          onExport={(format) => { void (format === 'csv' ? exportHistoryCsv : exportHistoryJson)(documentId, serverFilters, visible); }}
        />
        <HistorySummary events={baseline} lifecycleStage={lifecycleStage} />
        <HistoryFilters value={filters} users={users} eventTypes={eventTypes} onChange={setFilters} />
        <div className="history-sidebar__body" aria-busy={history.isFetching}>
          {usingFallback ? <p className="muted" role="status">Showing events derived from document data.</p> : null}
          <HistoryTimeline
            events={visible}
            hasAny={baseline.length > 0}
            isLoading={history.isLoading}
            isError={history.isError && !usingFallback}
            onRetry={history.refetch}
          />
        </div>
      </div>
    </SidebarComponent>
  );
}
