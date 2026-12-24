// Export status of a whole document. The server decides it and sends it with the document, so it covers every export (not only
// the newest ones) and everyone who sees the document sees it.
export type DocumentExport = {
  status: string;
  delivered: number;
  failed: number;
  /** Waiting for a paused destination. */
  paused: number;
  sending: number;
  total: number;
  /** The export to open: a failed one first. */
  exportId?: string | null;
  /** A failed export can be sent again. */
  canRetry: boolean;
};

type Shown = { icon: string; label: string; tone: 'neutral' | 'warning' | 'info' | 'success' | 'danger' };
const SHOWN: Record<string, Shown> = {
  NotExported: { icon: '⚪', label: 'Not Exported', tone: 'neutral' },
  Exporting: { icon: '🔵', label: 'Exporting', tone: 'info' },
  PartlyExported: { icon: '🟠', label: 'Partly exported', tone: 'warning' },
  Waiting: { icon: '🟡', label: 'Waiting (paused)', tone: 'warning' },
  Exported: { icon: '🟢', label: 'Exported', tone: 'success' },
  ExportFailed: { icon: '🔴', label: 'Export Failed', tone: 'danger' },
};
export const shownExport = (value?: DocumentExport | null): Shown => SHOWN[value?.status ?? ''] ?? SHOWN.NotExported;

/** Failures that the main status does not say by itself. */
export const hiddenFailures = (value?: DocumentExport | null) => (value && value.status !== 'ExportFailed' ? value.failed : 0);

/** "2 of 4 delivered, 1 failed, 1 paused"; empty when the status says it all. */
export function exportCounts(value?: DocumentExport | null, withFailed = true): string {
  if (!value || value.total === 0) return '';
  const plain = value.total === 1 || [value.delivered, value.failed].includes(value.total);
  if (plain) return '';
  return [
    `${value.delivered} of ${value.total} delivered`,
    withFailed && value.failed > 0 ? `${value.failed} failed` : '',
    value.sending > 0 ? `${value.sending} being sent` : '',
    value.paused > 0 ? `${value.paused} paused` : '',
  ].filter(Boolean).join(', ');
}

/** The status `DocumentRowAction` needs to offer Retry Export: only when a retry can work and the person may retry. */
export const retryStatus = (value: DocumentExport | null | undefined, mayRetry: boolean) => (value?.canRetry && mayRetry ? 'ExportFailed' : null);

/** How often a page asks again while exports are being sent. */
export const EXPORTING_POLL_MS = 15_000;
