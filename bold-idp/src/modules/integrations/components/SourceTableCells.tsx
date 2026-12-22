import type { ReactNode } from 'react';
import '@/modules/integrations/overview/integrationsOverview.css';

export type SourceKind = 'email' | 'folder' | 'sftp' | 'api';

const ICON_PATHS: Record<SourceKind, ReactNode> = {
  email: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  sftp: <><rect x="3" y="4" width="18" height="7" rx="1.5" /><rect x="3" y="13" width="18" height="7" rx="1.5" /><path d="M7 7.5h.01M7 16.5h.01" /></>,
  api: <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12" />,
};

export function SourceIcon({ kind }: { kind: SourceKind }) {
  return (
    <span className="int-src__icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS[kind]}</svg>
    </span>
  );
}

/** Icon, name, one muted line and one monospace line (address, path or endpoint). */
export function SourceNameCell({ kind, name, sub, mono, extra }: { kind: SourceKind; name: string; sub?: ReactNode; mono?: ReactNode; extra?: ReactNode }) {
  return (
    <div className="int-src">
      <SourceIcon kind={kind} />
      <div className="int-src__text">
        <b className="int-src__name">{name}</b>
        {sub ? <span className="int-src__sub">{sub}</span> : null}
        {mono ? <span className="int-src__mono">{mono}</span> : null}
        {extra}
      </div>
    </div>
  );
}

/** Stacked lines: the first in normal text, the others muted. */
export function StackCell({ lines }: { lines: ReactNode[] }) {
  const [first, ...rest] = lines.filter((l) => l !== null && l !== undefined && l !== false);
  return (
    <div className="int-stack">
      <span className="int-stack__main">{first}</span>
      {rest.map((l, i) => <span key={i} className="int-stack__sub">{l}</span>)}
    </div>
  );
}

/** Status pill with the error text under it, in red. */
export function StatusCell({ pill, error }: { pill: ReactNode; error?: string | null }) {
  return (
    <div className="int-stack">
      <span>{pill}</span>
      {error ? <span className="int-status__error" title={error}>{error}</span> : null}
    </div>
  );
}

function shortWhen(value: string): string {
  const d = new Date(value);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

/** Time (only the time when it is today; full date and time on hover) and an optional count line. */
export function LastCheckedCell({ value, note }: { value?: string | null; note?: ReactNode }) {
  return (
    <div className="int-stack">
      <span className="int-stack__main" title={value ? new Date(value).toLocaleString() : undefined}>{value ? shortWhen(value) : '—'}</span>
      {note !== undefined && note !== null ? <span className="int-stack__sub">{note}</span> : null}
    </div>
  );
}
