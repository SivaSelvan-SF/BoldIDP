import { useEffect, useRef, useState } from 'react';
import { getReprocessing, type ReprocessingDocument } from '../../api/schemaArtifactApi';

const POLL_MS = 4000;
/** An empty list right after a save can mean "not queued yet", so "done" needs this many empty polls in a row (unless documents were seen first). */
const EMPTY_POLLS_TO_FINISH = 2;
/** How long the completion message stays before it hides itself. */
const DONE_VISIBLE_MS = 5000;

/**
 * Polls the documents a schema change sent back for processing until none is left. `startedWith` is how many the save reported,
 * so the panel can say how many are done. It is "active" from the first render, so it never shows "done" before the first answer.
 */
export function useReprocessing(schemaName: string | null, startedWith = 0) {
  const [items, setItems] = useState<ReprocessingDocument[]>([]);
  const [active, setActive] = useState(Boolean(schemaName));
  const [seen, setSeen] = useState(false);
  const total = useRef(startedWith);

  useEffect(() => {
    total.current = startedWith;
    if (!schemaName) { setItems([]); setActive(false); setSeen(false); return undefined; }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let seenDocuments = false;
    let emptyPolls = 0;
    setActive(true);
    setSeen(false);
    const tick = async () => {
      try {
        const next = await getReprocessing(schemaName);
        if (stopped) return;
        setItems(next);
        total.current = Math.max(total.current, next.length);
        if (next.length > 0) {
          seenDocuments = true;
          emptyPolls = 0;
          setSeen(true);
        } else {
          emptyPolls += 1;
          if (seenDocuments || emptyPolls >= EMPTY_POLLS_TO_FINISH) { setActive(false); return; }
        }
      } catch {
        if (stopped) return; // a failed poll never counts as empty
      }
      timer = setTimeout(() => { void tick(); }, POLL_MS);
    };
    void tick();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [schemaName, startedWith]);

  return { items, active, seen, total: total.current };
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/**
 * The schema editor's one message after a save that sends documents back for processing: what was saved, the progress, and
 * then "back in review" (hidden by `onDismiss` after a few seconds).
 */
export function ReprocessingStatus({ schemaName, startedWith, savedLabel = 'Fields', destinationsUpdated = null, onDismiss }: {
  schemaName: string | null;
  startedWith: number;
  savedLabel?: string;
  destinationsUpdated?: number | null;
  onDismiss?: () => void;
}) {
  const { items, active, seen, total } = useReprocessing(schemaName, startedWith);
  const finished = Boolean(schemaName) && !active && items.length === 0;
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss; // a ref, so a new inline callback never restarts the timer
  useEffect(() => {
    if (!finished) return undefined;
    const timer = setTimeout(() => dismiss.current?.(), DONE_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [finished]);

  if (!schemaName || total === 0) return null;
  if (finished) {
    return <div role="status" className="schema-editor__banner schema-editor__banner--success">All {plural(total, 'document')} {total === 1 ? 'was' : 'were'} processed again with the new schema and are back in review.</div>;
  }
  const done = seen ? Math.max(0, total - items.length) : 0; // never claim "N done" before documents were seen
  return (
    <div role="status" aria-live="polite" className="schema-editor__banner schema-editor__banner--success" style={{ display: 'grid', gap: 4 }}>
      <b>{savedLabel} saved. {destinationsUpdated ? `${plural(destinationsUpdated, 'destination')} updated. ` : ''}Reprocessing {plural(total, 'document')} after the schema change… {done} done.</b>
      <ul style={{ margin: 0, paddingLeft: 18, maxHeight: 120, overflow: 'auto' }}>
        {items.map((d) => (
          <li key={d.documentId}>{d.fileName} <span className="muted">— {d.status === 'Processing' ? `${d.stage} ${d.progress}%` : 'Queued'}</span></li>
        ))}
      </ul>
    </div>
  );
}

// Lists ask again at once when a reprocess starts (the hook stops polling while nothing is reprocessing).
const listeners = new Set<() => void>();

/** Tells every reprocessing list to refresh now, for example right after the user started a reprocess. */
export function notifyReprocessingChanged() {
  listeners.forEach((listener) => listener());
}

/** Label for a document being processed again, from the reason the server gives. */
export function reprocessingTitle(reason?: string | null): string {
  const text = (reason ?? '').toLowerCase();
  if (text.includes('re-extracted')) return 'Processed again with OCR and extraction (requested manually)';
  if (text.includes('manually')) return 'Classified again against the current schemas (requested manually)';
  return 'Processed again after a schema change';
}

/**
 * Every document currently being processed again (after a schema change or a manual reprocess), refreshed while there are some;
 * for lists and pages that mark those documents "Reprocessing".
 */
export function useReprocessingDocuments(pollMs = 10000, idlePollMs = 15000) {
  const [items, setItems] = useState<ReprocessingDocument[]>([]);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let paused = false;
    const tick = async () => {
      if (timer) { clearTimeout(timer); timer = undefined; }
      // Hidden tabs do not poll; returning to the tab asks again at once.
      paused = document.visibilityState === 'hidden';
      if (paused) return;
      try {
        const next = await getReprocessing();
        if (stopped) return;
        // Same list as before: keep it, so pages showing it do not redraw on every check.
        setItems((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
        // While nothing is reprocessing it still checks now and then: a schema change saved on another page (or by another user)
        // sends documents back without this page knowing.
        timer = setTimeout(() => { void tick(); }, next.length > 0 ? pollMs : idlePollMs);
      } catch {
        // No list when the server cannot say; nothing is marked.
      }
    };
    const refresh = () => { void tick(); };
    const onVisible = () => { if (paused && document.visibilityState !== 'hidden') void tick(); };
    listeners.add(refresh);
    document.addEventListener('visibilitychange', onVisible);
    void tick();
    return () => { stopped = true; listeners.delete(refresh); document.removeEventListener('visibilitychange', onVisible); if (timer) clearTimeout(timer); };
  }, [pollMs, idlePollMs]);
  return items;
}

/** Review queue notice: documents sent back for processing leave the queue and come back with a fresh review. */
export function ReprocessingNotice() {
  const items = useReprocessingDocuments();
  if (items.length === 0) return null;
  return (
    <div role="status" aria-live="polite" className="schema-editor__banner schema-editor__banner--warning" style={{ marginBottom: 12 }}>
      <b>Reprocessing {items.length} document{items.length === 1 ? '' : 's'}.</b> {items.length === 1 ? 'It returns' : 'They return'} to this queue with a fresh review when done:{' '}
      {items.slice(0, 5).map((d) => d.fileName).join(', ')}{items.length > 5 ? ` and ${items.length - 5} more` : ''}.
    </div>
  );
}
