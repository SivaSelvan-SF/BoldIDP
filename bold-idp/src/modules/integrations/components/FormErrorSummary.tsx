import '@/modules/integrations/overview/integrationsOverview.css';

/**
 * One line next to Save that says how many fields still need fixing, so a field error that is scrolled out of view
 * is not missed. It only counts: each message stays next to its own field and is not repeated here.
 */
export function FormErrorSummary({ count, visible }: { count: number; visible: boolean }) {
  if (!visible || count === 0) return null;
  return (
    <p className="int-form-summary" aria-live="polite" data-testid="form-error-summary">
      {count === 1 ? 'Fix the field marked above to continue.' : `Fix the ${count} fields marked above to continue.`}
    </p>
  );
}

/** True for a whole drive or volume root such as C:\, D:, \\?\C:\ or /. */
export function isDriveRoot(path: string): boolean {
  const p = path.trim();
  return /^[A-Za-z]:[\\/]?$/.test(p) || p === '/' || p === '\\';
}

/** True for an address that sends data without encryption. */
export function isPlainHttp(url: string | undefined | null): boolean {
  return /^http:\/\//i.test((url ?? '').trim());
}
