import { useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useHasPermission } from '@/app/access/SectionGuard';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { IntegrationsTabs } from '../IntegrationsTabs';
import { IntegrationSourcesTabs } from '../IntegrationSourcesTabs';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { SftpSourceDialog } from './SftpSourceDialog';
import { sftpAfterImportLabel, sftpPollLabel } from './sftpSourceRules';
import type { SftpSourceDto } from './sftpSourcesApi';
import { useDeleteSftpSource, usePollSftpNow, useSftpActivity, useSftpSettings, useSftpSources, useToggleSftpSource } from './useSftpSources';
import '../email/emailSources.css';
import { SourceRowActions, type RowMenuAction } from '../components/SourceRowActions';
import { LastCheckedCell, SourceNameCell, StackCell, StatusCell } from '../components/SourceTableCells';
import './sftpSources.css';

const when = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—');
const STATUS_PILL = {
  Draft: ['p-n', 'Draft'],
  Running: ['p-ok', 'Running'],
  Warning: ['p-warn', 'Warning'],
  Error: ['p-bad', 'Error'],
  Paused: ['p-n', 'Paused'],
} as const;
const RESULT_PILL: Record<string, string> = { Imported: 'p-ok', Failed: 'p-bad', Skipped: 'p-n' };

function StatusPill({ status }: { status: string }) {
  const [tone, label] = STATUS_PILL[status as keyof typeof STATUS_PILL] ?? ['p-n', status];
  return <span className={`pill ${tone}`}>{label}</span>;
}

/** Integrations > SFTP sources (S-009F client). Sits next to Watched folders. */
export function SftpSourcesPage() {
  const canManage = useHasPermission('Integrations.Manage');
  const sources = useSftpSources();
  const settings = useSftpSettings();
  const activity = useSftpActivity(sources.data?.map((s) => s.id));
  const toggle = useToggleSftpSource();
  const pollNow = usePollSftpNow();
  const remove = useDeleteSftpSource();
  const [dialog, setDialog] = useState<{ open: boolean; source: SftpSourceDto | null }>({ open: false, source: null });
  const [confirmDelete, setConfirmDelete] = useState<SftpSourceDto | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [activityFor, setActivityFor] = useState<{ id: string; name: string } | null>(null);
  const items = sources.data ?? [];

  /** View activity: show only this source's rows in the activity table and scroll to it. */
  function showActivity(source: { id: string; name: string }) {
    setActivityFor({ id: source.id, name: source.name });
    document.getElementById('sftp-activity-heading')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }
  const attention = items.filter((s) => s.status === 'Warning' || s.status === 'Error');
  const running = items.filter((s) => s.status === 'Running' || s.status === 'Warning').length;

  async function run(action: () => Promise<unknown>, success: string) {
    setMessage(null);
    try {
      await action();
      setMessage({ tone: 'success', text: success });
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : 'The request failed.' });
    }
  }

  const polling = (s: SftpSourceDto) => s.status === 'Running' || s.status === 'Warning';

  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current="SFTP sources" />
          <h1>SFTP sources</h1>
          <p className="sub">PDF, JPG and PNG files on your SFTP servers are fetched on a schedule and sent straight to processing.</p>
        </div>
      </div>

      <IntegrationsTabs current="sources" />
      <IntegrationSourcesTabs current="sftp" />
      {canManage ? <div className="bar"><ButtonComponent type="button" cssClass="button primary" onClick={() => setDialog({ open: true, source: null })}>Add SFTP source</ButtonComponent></div> : null}

      {settings.data && !settings.data.enabled ? (
        <p className="schema-editor__banner schema-editor__banner--warning email-sources__banner" role="note">
          SFTP sources are turned off on this server. An administrator must set <code>SftpIntake:Enabled</code> to <code>true</code>.
        </p>
      ) : null}

      {attention.length > 0 ? (
        <div className="schema-editor__banner schema-editor__banner--error email-sources__banner" role="status">
          <b>{attention.length} SFTP source{attention.length > 1 ? 's need' : ' needs'} attention.</b> Fix the problem shown, test the connection, then resume or poll now. Files stay on the server until then.
        </div>
      ) : null}

      {message ? (
        <p className={`schema-editor__banner schema-editor__banner--${message.tone} email-sources__banner`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
      ) : null}

      {sources.isError ? (
        <ErrorState title="SFTP sources unavailable" description={sources.error instanceof Error ? sources.error.message : 'Failed to load SFTP sources.'} onRetry={() => { void sources.refetch(); }} />
      ) : sources.isPending ? (
        <LoadingState title="Loading SFTP sources" />
      ) : items.length === 0 ? (
        <EmptyState title="No SFTP sources yet" description="Add one to import documents that partners upload to an SFTP server." />
      ) : (
        <>
          <p className="muted email-sources__summary">{running} of {items.length} running</p>
          <div className="tw">
            <table aria-label="SFTP sources" className="int-src-table">
              <thead>
                <tr><th>Source</th><th>Schedule and after import</th><th>Status</th><th>Last checked</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {items.map((s) => {
                  const toggleSource = () => { void run(() => toggle.mutateAsync({ id: s.id, enabled: !polling(s) }), polling(s) ? `${s.name} paused. New files stay on the server.` : `${s.name} resumed.`); };
                  const main = s.status === 'Draft'
                    ? { text: 'Start', ariaLabel: `Start ${s.name}`, primary: true, disabled: toggle.isPending, onClick: () => { void run(() => toggle.mutateAsync({ id: s.id, enabled: true }), `${s.name} started.`); } }
                    : polling(s)
                      ? { text: 'Sync', ariaLabel: `Sync ${s.name}`, disabled: pollNow.isPending, onClick: () => { void run(() => pollNow.mutateAsync(s.id), `${s.name} will be checked within a minute.`); } }
                      : { text: 'Resume', ariaLabel: `Resume ${s.name}`, disabled: toggle.isPending, onClick: toggleSource };
                  const menu: RowMenuAction[] = [
                    ...(canManage ? [{ key: 'edit', text: 'Edit', onSelect: () => setDialog({ open: true, source: s }) }] : []),
                    ...(polling(s) ? [{ key: 'toggle', text: 'Pause', disabled: toggle.isPending, onSelect: toggleSource }] : []),
                    { key: 'activity', text: 'View activity', onSelect: () => showActivity(s) },
                    ...(canManage ? [{ key: 'delete', text: 'Delete', danger: true, onSelect: () => setConfirmDelete(s) }] : []),
                  ];
                  return (
                    <tr key={s.id}>
                      <td>
                        <SourceNameCell kind="sftp" name={s.name} sub={!s.hostKeyFingerprint ? 'Host key not verified' : undefined}
                          mono={`${s.username}@${s.host}:${s.port}${s.sourceFolder}${s.includeSubfolders ? ' (and subfolders)' : ''}`} />
                      </td>
                      <td><StackCell lines={[`Every ${sftpPollLabel(s.pollIntervalMinutes)}`, sftpAfterImportLabel(s), `Failures: ${s.failedFolder || 'left in place'}`]} /></td>
                      <td><StatusCell pill={<StatusPill status={s.status} />} error={s.status === 'Warning' || s.status === 'Error' ? s.lastError : null} /></td>
                      <td><LastCheckedCell value={s.lastCheckedOn} note={`${s.importedToday} today`} /></td>
                      <td><SourceRowActions rowId={s.id} name={s.name} main={main} menu={menu} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted email-sources__note">A file is moved or deleted only after Bold IDP accepts it. A file is never imported twice unless it is replaced on the server.</p>
        </>
      )}

      <h2 id="sftp-activity-heading" className="email-sources__heading">SFTP activity</h2>
      {activityFor ? (
        <p className="int-activity-filter">Showing activity for <b>{activityFor.name}</b> only. <ButtonComponent type="button" cssClass="e-flat e-small" onClick={() => setActivityFor(null)}>Show all</ButtonComponent></p>
      ) : null}
      {activity.isError ? (
        <p className="muted">Activity is unavailable right now.</p>
      ) : !activity.data ? (
        <p className="muted">{items.length === 0 && !sources.isPending ? 'No files have been checked yet.' : 'Loading activity…'}</p>
      ) : activity.data.items.length === 0 ? (
        <p className="muted">No files have been checked yet.</p>
      ) : (
        <div className="tw">
          <table aria-label="SFTP activity">
            <thead><tr><th>When</th><th>Source</th><th>File</th><th>Result</th><th>Details</th></tr></thead>
            <tbody>
              {activity.data.items.filter((a) => !activityFor || a.sourceId === activityFor.id).map((a) => (
                <tr key={a.id}>
                  <td>{when(a.occurredOn)}</td>
                  <td>{a.sourceName}</td>
                  <td>{a.from}</td>
                  <td><span className={`pill ${RESULT_PILL[a.result] ?? 'p-n'}`}>{a.result}</span></td>
                  <td className="email-sources__detail">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SftpSourceDialog open={dialog.open} source={dialog.source} onClose={() => setDialog({ open: false, source: null })} />

      {confirmDelete ? (
        <div className="review-dialog__overlay" onKeyDown={(e) => { if (e.key === 'Escape') setConfirmDelete(null); }}>
          <div className="review-dialog" role="alertdialog" aria-modal="true" aria-labelledby="sftp-delete-title">
            <header className="review-dialog__header"><h2 id="sftp-delete-title" className="review-dialog__title">Delete {confirmDelete.name}?</h2></header>
            <div className="review-dialog__body email-source-form">
              <p>Bold IDP stops polling this server and deletes the saved credentials. Files on the SFTP server are not changed, and documents already imported are kept.</p>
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
