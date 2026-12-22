import { useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useHasPermission } from '@/app/access/SectionGuard';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { IntegrationsTabs } from '../IntegrationsTabs';
import { IntegrationSourcesTabs } from '../IntegrationSourcesTabs';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { WatchedFolderDialog } from './WatchedFolderDialog';
import { afterImportLabel, pollLabel } from './watchedFolderRules';
import type { FolderSourceDto } from './watchedFoldersApi';
import {
  useCheckFolderAgain, useDeleteFolderSource, useFolderActivity, useFolderIntakeSettings, useFolderSources, useToggleFolderSource,
} from './useWatchedFolders';
import '../email/emailSources.css';
import { SourceRowActions, type RowMenuAction } from '../components/SourceRowActions';
import { LastCheckedCell, SourceNameCell, StackCell, StatusCell } from '../components/SourceTableCells';
import './watchedFolders.css';

const when = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—');
const STATUS_PILL = { Active: ['p-ok', 'Active'], Paused: ['p-n', 'Paused'], NeedsAttention: ['p-bad', 'Needs attention'] } as const;
const RESULT_PILL: Record<string, string> = { Imported: 'p-ok', Failed: 'p-bad', Skipped: 'p-n' };

function StatusPill({ status }: { status: string }) {
  const [tone, label] = STATUS_PILL[status as keyof typeof STATUS_PILL] ?? ['p-n', status];
  return <span className={`pill ${tone}`}>{label}</span>;
}

/** Integrations > Watched folders (S-009D client). */
export function WatchedFoldersPage() {
  const canManage = useHasPermission('Integrations.Manage');
  const sources = useFolderSources();
  const settings = useFolderIntakeSettings();
  const activity = useFolderActivity(sources.data?.map((s) => s.id));
  const toggle = useToggleFolderSource();
  const checkAgain = useCheckFolderAgain();
  const remove = useDeleteFolderSource();
  const [dialog, setDialog] = useState<{ open: boolean; source: FolderSourceDto | null }>({ open: false, source: null });
  const [confirmDelete, setConfirmDelete] = useState<FolderSourceDto | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [activityFor, setActivityFor] = useState<{ id: string; name: string } | null>(null);
  const items = sources.data ?? [];

  /** View activity: show only this source's rows in the activity table and scroll to it. */
  function showActivity(source: { id: string; name: string }) {
    setActivityFor({ id: source.id, name: source.name });
    document.getElementById('folder-activity-heading')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }
  const attention = items.filter((s) => s.status === 'NeedsAttention');
  const active = items.filter((s) => s.status === 'Active').length;

  async function run(action: () => Promise<unknown>, success: string) {
    setMessage(null);
    try {
      await action();
      setMessage({ tone: 'success', text: success });
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : 'The request failed.' });
    }
  }

  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current="Watched folders" />
          <h1>Watched folders</h1>
          <p className="sub">PDF, JPG and PNG files dropped into a folder on the Bold IDP server are imported and auto-classified.</p>
        </div>
      </div>

      <IntegrationsTabs current="sources" />
      <IntegrationSourcesTabs current="folders" />
      {canManage ? <div className="bar"><ButtonComponent type="button" cssClass="button primary" onClick={() => setDialog({ open: true, source: null })}>Add watched folder</ButtonComponent></div> : null}

      {settings.data && !settings.data.enabled ? (
        <p className="schema-editor__banner schema-editor__banner--warning email-sources__banner" role="note">
          Watched folders are not configured on this server. An administrator must set <code>FolderIntake:AllowedRoots</code> to the folders Bold IDP may read, then restart the server.
        </p>
      ) : null}

      {attention.length > 0 ? (
        <div className="schema-editor__banner schema-editor__banner--error email-sources__banner" role="status">
          <b>{attention.length} watched folder{attention.length > 1 ? 's' : ''} stopped importing.</b> Fix the problem shown, then click Check again. Files stay in the folder until then.
        </div>
      ) : null}

      {message ? (
        <p className={`schema-editor__banner schema-editor__banner--${message.tone} email-sources__banner`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
      ) : null}

      {sources.isError ? (
        <ErrorState title="Watched folders unavailable" description={sources.error instanceof Error ? sources.error.message : 'Failed to load watched folders.'} onRetry={() => { void sources.refetch(); }} />
      ) : sources.isPending ? (
        <LoadingState title="Loading watched folders" />
      ) : items.length === 0 ? (
        <EmptyState title="No watched folders yet" description="Add one to import files that scanners or other systems save to a folder." />
      ) : (
        <>
          <p className="muted email-sources__summary">{active} of {items.length} active</p>
          <div className="tw">
            <table aria-label="Watched folders" className="int-src-table">
              <thead>
                <tr><th>Folder</th><th>Watching and after import</th><th>Status</th><th>Last checked</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {items.map((s) => {
                  const toggleSource = () => { void run(() => toggle.mutateAsync({ id: s.id, enabled: !s.enabled }), s.enabled ? `${s.name} paused. New files stay in the folder.` : `${s.name} resumed.`); };
                  const main = s.status === 'NeedsAttention'
                    ? { text: 'Check again', primary: true, disabled: checkAgain.isPending, onClick: () => { void run(() => checkAgain.mutateAsync(s.id), `${s.name} will be checked again within a minute.`); } }
                    : s.enabled
                      ? { text: 'Sync', ariaLabel: `Sync ${s.name}`, disabled: checkAgain.isPending, onClick: () => { void run(() => checkAgain.mutateAsync(s.id), `${s.name} will be checked within a minute.`); } }
                      : { text: 'Resume', ariaLabel: `Resume ${s.name}`, disabled: toggle.isPending, onClick: toggleSource };
                  const menu: RowMenuAction[] = [
                    ...(canManage ? [{ key: 'edit', text: 'Edit', onSelect: () => setDialog({ open: true, source: s }) }] : []),
                    ...(main.text !== 'Resume' ? [{ key: 'toggle', text: s.enabled ? 'Pause' : 'Resume', disabled: toggle.isPending, onSelect: toggleSource }] : []),
                    { key: 'activity', text: 'View activity', onSelect: () => showActivity(s) },
                    ...(canManage ? [{ key: 'delete', text: 'Delete', danger: true, onSelect: () => setConfirmDelete(s) }] : []),
                  ];
                  return (
                    <tr key={s.id}>
                      <td>
                        <SourceNameCell kind="folder" name={s.name} sub={s.fileTypes.join(', ')}
                          mono={<>{s.path}{s.includeSubfolders ? ' (and subfolders)' : ''}</>} />
                      </td>
                      <td><StackCell lines={[`Every ${pollLabel(s.pollIntervalMinutes)}`, s.namePattern ? `Named ${s.namePattern}` : null, afterImportLabel(s), `Failures: ${s.failedFolder}`]} /></td>
                      <td><StatusCell pill={<StatusPill status={s.status} />} error={s.status === 'NeedsAttention' ? s.connectionError : null} /></td>
                      <td><LastCheckedCell value={s.lastCheckedOn} note={`${s.importedToday} today`} /></td>
                      <td><SourceRowActions rowId={s.id} name={s.name} main={main} menu={menu} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted email-sources__note">A file is moved or deleted only after it is imported. Files that keep failing are moved to the failure subfolder.</p>
        </>
      )}

      <h2 id="folder-activity-heading" className="email-sources__heading">Folder activity</h2>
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
          <table aria-label="Folder activity">
            <thead><tr><th>When</th><th>Folder</th><th>File</th><th>Result</th><th>Details</th></tr></thead>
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

      <WatchedFolderDialog open={dialog.open} source={dialog.source} onClose={() => setDialog({ open: false, source: null })} />

      {confirmDelete ? (
        <div className="review-dialog__overlay" onKeyDown={(e) => { if (e.key === 'Escape') setConfirmDelete(null); }}>
          <div className="review-dialog" role="alertdialog" aria-modal="true" aria-labelledby="wf-delete-title">
            <header className="review-dialog__header"><h2 id="wf-delete-title" className="review-dialog__title">Delete {confirmDelete.name}?</h2></header>
            <div className="review-dialog__body">
              <p>Bold IDP stops watching this folder. Files in the folder are not changed, and documents already imported are kept.</p>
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
