import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useEffect, useState } from 'react';
import { useHasPermission } from '@/app/access/SectionGuard';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { IntegrationsTabs } from '../IntegrationsTabs';
import { useIntegrationDestinations, type IntegrationDestination } from '../hooks/useIntegrationDestinations';
import { DestinationWizard, type SaveOptions } from './DestinationWizard';
import { KIND_TO_API, hostKeyNeedsConfirmation, kindFromApi, type DestinationKind } from './destinationConfig';
import type { DatabaseSchemaChange } from './databaseTables';
import { fetchWaitingExports } from './destinationsApi';
import { ConfirmDialog } from '../api-sources/ApiSourceDialogs';

const KINDS: DestinationKind[] = ['REST API', 'Database', 'SFTP'];
const NOTICE_TIMEOUT_MS = 3000;

/** A destination the person asked to delete; `waiting` is undefined while it is read and null when it could not be. */
type Deleting = { dest: IntegrationDestination; waiting?: number | null; busy: boolean };

function deleteText({ waiting }: Deleting): string {
  const settings = 'The destination and its settings are removed. This cannot be undone.';
  if (waiting === undefined) return `${settings} Checking for waiting exports…`;
  if (waiting === null) return `${settings} The number of waiting exports could not be checked. Any that wait will stop, will not be sent anywhere else and cannot be retried.`;
  if (waiting === 0) return `${settings} No exports are waiting for it.`;
  return `${settings} ${waiting === 1 ? '1 export is waiting for it. It' : `${waiting} exports are waiting for it. They`} will stop, will not be sent anywhere else and cannot be retried.`;
}

export function DestinationsPage() {
  const canManage = useHasPermission('Integrations.Manage');
  const { destinations, loading, error, refetch, createDestination, updateDestination, deleteDestination } = useIntegrationDestinations();
  const [wizard, setWizard] = useState<{ kind: DestinationKind; dest: IntegrationDestination | null } | null>(null);
  // The result of an action taken on this page (save, pause, delete). Errors of a dialog stay in the dialog.
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning' | 'error'; text: string } | null>(null);
  const openWizard = (next: { kind: DestinationKind; dest: IntegrationDestination | null }) => { setNotice(null); setWizard(next); };

  useEffect(() => { void refetch(); }, [refetch]);

  // Every notice closes by itself after 3 seconds (the same time as the schema toasts); the close icon dismisses it sooner.
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const items = destinations.filter((d) => kindFromApi(d.destinationType));

  const save = async (name: string, cfg: Record<string, string>, databaseChanges?: DatabaseSchemaChange[], options: SaveOptions = {}) => {
    if (!wizard) return;
    const { destinationType, authMethod } = KIND_TO_API[wizard.kind];
    const body = {
      name, destinationType, authMethod, credentialRef: 'EnvironmentVariable', credentialPath: cfg.secret ?? '', configurationJson: JSON.stringify(cfg), deliveryMode: 'OnApproval',
      ...(databaseChanges && databaseChanges.length > 0 ? { databaseChanges } : {}),
      ...(options.secretsEnteredAgain ? { secretsEnteredAgain: true } : {}),
    };
    if (wizard.dest) await updateDestination(wizard.dest.id, { ...body, version: wizard.dest.version });
    else await createDestination(body);
    setWizard(null);
    setNotice(options.secretMissing
      ? { tone: 'warning', text: `${name} saved without a password, key or token. Deliveries will fail until you add it.` }
      : { tone: 'success', text: `${name} saved.` });
  };

  const togglePause = async (d: IntegrationDestination) => {
    try {
      await updateDestination(d.id, { isEnabled: !d.isEnabled, version: d.version });
      await refetch();
      setNotice({ tone: 'success', text: `${d.name} ${d.isEnabled ? 'paused. Exports to it wait and are sent when you resume it.' : 'resumed. Exports that waited are sent now.'}` });
    } catch (e) {
      setNotice({ tone: 'error', text: e instanceof Error ? e.message : 'The change failed.' });
    }
  };

  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const askDelete = async (dest: IntegrationDestination) => {
    setNotice(null);
    setDeleting({ dest, busy: false });
    const waiting = await fetchWaitingExports(dest.id).catch(() => null);
    setDeleting((current) => (current?.dest.id === dest.id ? { ...current, waiting } : current));
  };

  const remove = async (d: IntegrationDestination) => {
    setDeleting((current) => (current ? { ...current, busy: true } : current));
    try {
      await deleteDestination(d.id);
      setNotice({ tone: 'success', text: `${d.name} deleted.` });
    } catch (e) {
      setNotice({ tone: 'error', text: e instanceof Error ? e.message : 'The destination could not be deleted.' });
    }
    setDeleting(null);
  };

  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current="Destinations" />
          <h1>Integrations</h1>
          <p className="sub">Connect where documents come from and where results go.</p>
        </div>
        <div className="bar bar--end" style={{ marginBottom: 0 }}>{canManage && KINDS.map((k) => <ButtonComponent key={k} type="button" cssClass="btn" onClick={() => openWizard({ kind: k, dest: null })}>Add {k}</ButtonComponent>)}</div>
      </div>
      <IntegrationsTabs current="destinations" />
      <div className="bar">
        {canManage && KINDS.map((k) => <ButtonComponent key={k} type="button" cssClass="btn pri" onClick={() => openWizard({ kind: k, dest: null })}>Add {k}</ButtonComponent>)}
      </div>
      {notice ? (
        <div className={`schema-editor__banner schema-editor__banner--${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <p style={{ margin: 0 }}>{notice.text}</p>
          <ButtonComponent type="button" cssClass="ibtn" aria-label="Dismiss notification" onClick={() => setNotice(null)} style={{ width: 24, height: 24, flex: 'none' }}>✕</ButtonComponent>
        </div>
      ) : null}
      {error ? <p className="schema-editor__banner schema-editor__banner--error" role="alert">{error}</p> : null}
      {loading ? <p className="muted">Loading destinations…</p> : (
        <div className="tw">
          <table aria-label="Destinations">
            <thead><tr><th>Name</th><th>Type</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {items.length === 0 ? <tr><td colSpan={4} className="muted">No destinations yet. Add one to start delivering results.</td></tr> : null}
              {items.map((d) => (
                <tr key={d.id}>
                  <td>
                    {d.name}
                    {d.destinationType === 'SFTP' && hostKeyNeedsConfirmation(JSON.parse(d.configurationJson || '{}') as Record<string, string>)
                      ? <span className="note" style={{ display: 'block' }}>Host key: Recorded automatically, please confirm (Edit)</span> : null}
                  </td>
                  <td>{kindFromApi(d.destinationType)}</td>
                  <td><span className={`pill ${d.isEnabled ? 'p-ok' : 'p-n'}`}>{d.isEnabled ? 'Active' : 'Paused'}</span></td>
                  <td>
                    {canManage ? <ButtonComponent type="button" cssClass="btn sm" aria-label={`Edit ${d.name}`} onClick={() => openWizard({ kind: kindFromApi(d.destinationType)!, dest: d })}>Edit</ButtonComponent> : null}{' '}
                    <ButtonComponent type="button" cssClass="btn sm" aria-label={`${d.isEnabled ? 'Pause' : 'Resume'} ${d.name}`} onClick={() => { void togglePause(d); }}>{d.isEnabled ? 'Pause' : 'Resume'}</ButtonComponent>{' '}
                    {canManage ? <ButtonComponent type="button" cssClass="btn sm" aria-label={`Delete ${d.name}`} onClick={() => { void askDelete(d); }}>Delete</ButtonComponent> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {deleting ? (
        <ConfirmDialog title={`Delete ${deleting.dest.name}?`} body={deleteText(deleting)} confirmLabel="Delete destination"
          busy={deleting.busy || deleting.waiting === undefined} onConfirm={() => { void remove(deleting.dest); }} onCancel={() => { if (!deleting.busy) setDeleting(null); }} />
      ) : null}
      {wizard ? (
        <DestinationWizard
          kind={wizard.kind}
          initialName={wizard.dest?.name}
          initialConfig={wizard.dest ? (JSON.parse(wizard.dest.configurationJson || '{}') as Record<string, string>) : undefined}
          destinationId={wizard.dest?.id}
          savedSecrets={wizard.dest?.savedSecrets}
          onCancel={() => setWizard(null)}
          onSave={save}
        />
      ) : null}
    </>
  );
}
