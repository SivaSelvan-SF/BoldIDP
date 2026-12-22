import { useEffect, useRef, useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useHasPermission } from '@/app/access/SectionGuard';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { IntegrationsTabs } from '../IntegrationsTabs';
import { IntegrationSourcesTabs } from '../IntegrationSourcesTabs';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { EmailSourceDialog } from './EmailSourceDialog';
import { actionLabel, pollLabel, typeLabel } from './emailSourceRules';
import type { EmailSourceDto } from './emailSourcesApi';
import {
  useDeleteEmailSource, useEmailActivity, useEmailIntakeSettings, useEmailSources, usePollEmailSourceNow,
  useReconnectEmailSource, useToggleEmailSource,
} from './useEmailSources';
import { SignInError, signInWithPopup } from './emailSignIn';
import './emailSources.css';
import { SourceRowActions, type RowMenuAction } from '../components/SourceRowActions';
import { LastCheckedCell, SourceNameCell, StackCell, StatusCell } from '../components/SourceTableCells';

const SUCCESS_MESSAGE_MS = 5000;

const when = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—');
const STATUS_PILL = { Active: ['p-ok', 'Active'], Paused: ['p-n', 'Paused'], NeedsAttention: ['p-bad', 'Needs attention'] } as const;
const RESULT_PILL: Record<string, string> = { Imported: 'p-ok', Failed: 'p-bad', Skipped: 'p-n' };

function StatusPill({ status }: { status: string }) {
  const [tone, label] = STATUS_PILL[status as keyof typeof STATUS_PILL] ?? ['p-n', status];
  return <span className={`pill ${tone}`}>{label}</span>;
}

/** Integrations > Email sources (S-009C client). */
export function EmailSourcesPage() {
  const canManage = useHasPermission('Integrations.Manage');
  const sources = useEmailSources();
  const activity = useEmailActivity();
  const toggle = useToggleEmailSource();
  const pollNow = usePollEmailSourceNow();
  const reconnect = useReconnectEmailSource();
  const remove = useDeleteEmailSource();
  const settings = useEmailIntakeSettings();
  const live = settings.data?.connectorMode === 'Live';
  const [dialog, setDialog] = useState<{ open: boolean; source: EmailSourceDto | null }>({ open: false, source: null });
  const [confirmDelete, setConfirmDelete] = useState<EmailSourceDto | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [activityFor, setActivityFor] = useState<{ id: string; name: string } | null>(null);
  const items = sources.data ?? [];
  const attention = items.filter((s) => s.status === 'NeedsAttention');
  const active = items.filter((s) => s.status === 'Active').length;

  const clearTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(clearTimer.current), []);

  async function run(action: () => Promise<unknown>, success: string) {
    clearTimeout(clearTimer.current);
    setMessage(null);
    try {
      await action();
      setMessage({ tone: 'success', text: success });
      clearTimer.current = setTimeout(() => setMessage(null), SUCCESS_MESSAGE_MS);
    } catch (error) {
      if (error instanceof SignInError && error.cancelled) return;
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : 'The request failed.' });
    }
  }

  /** View activity: show only this source's rows in the activity table and scroll to it. */
  function showActivity(source: EmailSourceDto) {
    setActivityFor({ id: source.id, name: source.name });
    document.getElementById('email-activity-heading')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  /** Live: real popup sign-in, then reconnect with the new connection. Simulated: reconnect with the same account. */
  async function signInAgain(source: EmailSourceDto) {
    if (!live) return reconnect.mutateAsync({ id: source.id, account: source.account });
    const signedIn = await signInWithPopup(source.type);
    return reconnect.mutateAsync({ id: source.id, connectionId: signedIn.connectionId });
  }

  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current="Email sources" />
          <h1>Email sources</h1>
          <p className="sub">PDF, JPG and PNG attachments from Microsoft 365, Gmail and IMAP (Outlook or Gmail) mailboxes are imported and auto-classified.</p>
        </div>
      </div>

      <IntegrationsTabs current="sources" />
      <IntegrationSourcesTabs current="email" />
      {canManage ? <div className="bar"><ButtonComponent type="button" cssClass="button primary" onClick={() => setDialog({ open: true, source: null })}>Add email source</ButtonComponent></div> : null}

      {settings.data && !live ? (
        <p className="schema-editor__banner schema-editor__banner--warning email-sources__banner" role="note">
          Simulated mode: sign-in and mailboxes are simulated on the server. No real Microsoft 365, Gmail or IMAP mailbox is read.
        </p>
      ) : null}

      {attention.length > 0 ? (
        <div className="schema-editor__banner schema-editor__banner--error email-sources__banner" role="status">
          <b>{attention.length} email source{attention.length > 1 ? 's' : ''} stopped importing.</b> Sign in again to resume. Mail stays in the mailbox until then.
        </div>
      ) : null}

      {message ? (
        <p className={`schema-editor__banner schema-editor__banner--${message.tone} email-sources__banner`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
      ) : null}

      {sources.isError ? (
        <ErrorState title="Email sources unavailable" description={sources.error instanceof Error ? sources.error.message : 'Failed to load email sources.'} onRetry={() => { void sources.refetch(); }} />
      ) : sources.isPending ? (
        <LoadingState title="Loading email sources" />
      ) : items.length === 0 ? (
        <EmptyState title="No email sources yet" description="Add one to import attachments automatically." />
      ) : (
        <>
          <p className="muted email-sources__summary">{active} of {items.length} active</p>
          <div className="tw">
            <table aria-label="Email sources" className="int-src-table">
              <thead>
                <tr><th>Source</th><th>Watching and after import</th><th>Status</th><th>Last checked</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {items.map((s) => {
                  const toggleSource = () => { void run(() => toggle.mutateAsync({ id: s.id, enabled: !s.enabled }), s.enabled ? `${s.name} paused. New email stays in the mailbox.` : `${s.name} resumed.`); };
                  const main = s.status === 'NeedsAttention'
                    ? { text: 'Sign in again', primary: true, disabled: reconnect.isPending, onClick: () => { void run(() => signInAgain(s), `${s.name} is signed in again.`); } }
                    : s.enabled
                      ? { text: 'Sync', ariaLabel: `Sync ${s.name}`, disabled: pollNow.isPending, onClick: () => { void run(() => pollNow.mutateAsync(s.id), `${s.name} will be checked within a minute.`); } }
                      : { text: 'Resume', ariaLabel: `Resume ${s.name}`, disabled: toggle.isPending, onClick: toggleSource };
                  const menu: RowMenuAction[] = [
                    ...(canManage ? [{ key: 'edit', text: 'Edit', onSelect: () => setDialog({ open: true, source: s }) }] : []),
                    ...(main.text !== 'Resume' ? [{ key: 'toggle', text: s.enabled ? 'Pause' : 'Resume', disabled: toggle.isPending, onSelect: toggleSource }] : []),
                    { key: 'activity', text: 'View activity', onSelect: () => showActivity(s) },
                    ...(canManage ? [{ key: 'delete', text: 'Delete', danger: true, onSelect: () => setConfirmDelete(s) }] : []),
                  ];
                  return (
                    <tr key={s.id}>
                      <td><SourceNameCell kind="email" name={s.name} sub={<>{typeLabel(s.type)} · signed in as {s.account}</>} mono={s.mailboxAddress || s.account} /></td>
                      <td><StackCell lines={[s.folder, `Every ${pollLabel(s.pollIntervalMinutes)}`, actionLabel(s.afterImport, s.type), `Failures: ${s.failedFolder}`]} /></td>
                      <td><StatusCell pill={<StatusPill status={s.status} />} error={s.status === 'NeedsAttention' ? s.connectionError : null} /></td>
                      <td><LastCheckedCell value={s.lastCheckedOn} /></td>
                      <td><SourceRowActions rowId={s.id} name={s.name} main={main} menu={menu} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted email-sources__note">An email is moved or marked only after all its attachments are imported. Failed emails are retried, then moved to the failure folder.</p>
        </>
      )}

      <h2 id="email-activity-heading" className="email-sources__heading">Email activity</h2>
      {activityFor ? (
        <p className="int-activity-filter">Showing activity for <b>{activityFor.name}</b> only. <ButtonComponent type="button" cssClass="e-flat e-small" onClick={() => setActivityFor(null)}>Show all</ButtonComponent></p>
      ) : null}
      {activity.isError ? (
        <p className="muted">Activity is unavailable right now.</p>
      ) : !activity.data ? (
        <p className="muted">Loading activity…</p>
      ) : activity.data.items.length === 0 ? (
        <p className="muted">No email has been checked yet.</p>
      ) : (
        <div className="tw">
          <table aria-label="Email activity">
            <thead><tr><th>Received</th><th>Source</th><th>From</th><th>Subject</th><th>Files</th><th>Result</th><th>Details</th></tr></thead>
            <tbody>
              {activity.data.items.filter((a) => !activityFor || a.sourceId === activityFor.id).map((a) => (
                <tr key={a.id}>
                  <td>{when(a.receivedOn)}</td>
                  <td>{a.sourceName}</td>
                  <td>{a.from}</td>
                  <td>{a.subject}</td>
                  <td>{a.attachmentCount}</td>
                  <td><span className={`pill ${RESULT_PILL[a.result] ?? 'p-n'}`}>{a.result}</span></td>
                  <td className="email-sources__detail">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EmailSourceDialog open={dialog.open} source={dialog.source} onClose={() => setDialog({ open: false, source: null })} />

      {confirmDelete ? (
        <div className="review-dialog__overlay" onKeyDown={(e) => { if (e.key === 'Escape') setConfirmDelete(null); }}>
          <div className="review-dialog" role="alertdialog" aria-modal="true" aria-labelledby="es-delete-title">
            <header className="review-dialog__header"><h2 id="es-delete-title" className="review-dialog__title">Delete {confirmDelete.name}?</h2></header>
            <div className="review-dialog__body">
              <p>Bold IDP stops importing from this source and removes its saved sign-in. Documents already imported are kept. Email in the mailbox is not changed.</p>
            </div>
            <div className="review-dialog__actions">
              <ButtonComponent type="button" cssClass="secondary-button" created={function focusSafeChoice(this: { element?: HTMLElement }) { this.element?.focus(); }} onClick={() => setConfirmDelete(null)}>Cancel</ButtonComponent>
              <ButtonComponent type="button" cssClass="button primary" disabled={remove.isPending}
                onClick={() => { const target = confirmDelete; setConfirmDelete(null); void run(() => remove.mutateAsync(target.id), `${target.name} deleted.`); }}>Delete</ButtonComponent>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
