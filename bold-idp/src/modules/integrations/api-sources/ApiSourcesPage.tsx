import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { IntegrationsTabs } from '../IntegrationsTabs';
import { IntegrationSourcesTabs } from '../IntegrationSourcesTabs';
import { fullEndpoint } from './apiSourceRules';
import { DeleteSourceDialog } from './ApiSourceDialogs';
import type { ApiSourceDto } from './apiSourcesApi';
import { useApiIntakeSettings, useApiSources, useCanManageApiSources, useDeleteApiSource, useSetApiSourceEnabled } from './useApiSources';
import './apiSources.css';
import '../email/emailSources.css';
import { SourceRowActions, type RowMenuAction } from '../components/SourceRowActions';
import { LastCheckedCell, SourceNameCell, StatusCell } from '../components/SourceTableCells';

export const apiSourcePath = (id: string) => AppRoutes.integrationsApiSourceDetail.replace(':sourceId', id);

/** Integrations › REST API sources (S-009E FR-07). */
export function ApiSourcesPage() {
  const sources = useApiSources();
  const settings = useApiIntakeSettings();
  const canManage = useCanManageApiSources();
  const navigate = useNavigate();
  const setEnabled = useSetApiSourceEnabled();
  const remove = useDeleteApiSource();
  const [confirmDelete, setConfirmDelete] = useState<ApiSourceDto | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const items = sources.data ?? [];
  const active = items.filter((s) => s.enabled).length;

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
          <IntegrationsBreadcrumb current="REST API sources" />
          <h1>REST API sources</h1>
          <p className="sub">Each source has its own HTTPS endpoint and API key, so other systems can send PDF, JPG and PNG files.</p>
        </div>
      </div>

      <IntegrationsTabs current="sources" />
      <IntegrationSourcesTabs current="api" />
      {canManage ? (
        <div className="bar">
          <ButtonComponent type="button" cssClass="button primary" onClick={() => navigate(AppRoutes.integrationsApiSourceNew)}>New REST API source</ButtonComponent>
        </div>
      ) : null}

      {!canManage ? (
        <p className="schema-editor__banner" role="note">View only. Changing sources needs the Integrations.Manage permission.</p>
      ) : null}

      {message ? (
        <p className={`schema-editor__banner schema-editor__banner--${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
      ) : null}

      {sources.isError ? (
        <ErrorState
          title="REST API sources unavailable"
          description={sources.error instanceof Error ? sources.error.message : 'Failed to load REST API sources.'}
          onRetry={() => { void sources.refetch(); }}
        />
      ) : sources.isPending ? (
        <LoadingState title="Loading REST API sources" />
      ) : items.length === 0 ? (
        <EmptyState title="No REST API sources yet" description="Create one to let another system send documents." />
      ) : (
        <>
          <p className="muted">{active} of {items.length} active</p>
          <div className="tw">
            <table aria-label="REST API sources" className="int-src-table">
              <thead>
                <tr><th>Source</th><th>Status</th><th>Last received</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {items.map((s) => {
                  const menu: RowMenuAction[] = canManage ? [
                    {
                      key: 'toggle', text: s.enabled ? 'Pause' : 'Resume', disabled: setEnabled.isPending,
                      onSelect: () => { void run(() => setEnabled.mutateAsync({ id: s.id, on: !s.enabled }), s.enabled ? `${s.name} paused. Uploads are refused with 403 SourceDisabled.` : `${s.name} resumed. Uploads are accepted again.`); },
                    },
                    { key: 'requests', text: 'View requests', onSelect: () => navigate(apiSourcePath(s.id)) },
                    { key: 'delete', text: 'Delete', danger: true, onSelect: () => setConfirmDelete(s) },
                  ] : [];
                  return (
                    <tr key={s.id}>
                      <td>
                        <SourceNameCell kind="api" name={s.name} sub={s.signingEnabled ? 'Signed requests (HMAC)' : 'API key only'}
                          mono={fullEndpoint(s.endpointPath, settings.data?.publicBaseUrl)} />
                      </td>
                      <td>
                        <StatusCell pill={<>{s.enabled ? <span className="pill p-ok">Active</span> : <span className="pill p-n">Disabled</span>}{' '}
                          {s.signingEnabled ? <span className="pill p-ok">HMAC-SHA256</span> : <span className="pill p-n">Off</span>}</>} />
                      </td>
                      <td><LastCheckedCell value={s.lastReceivedOn} note={`${s.accepted24h} accepted · ${s.rejected24h} rejected (24 h)`} /></td>
                      <td>
                        <SourceRowActions rowId={s.id} name={s.name} menu={menu}
                          mainNode={<Link className="e-btn e-small" to={apiSourcePath(s.id)} aria-label={`Open ${s.name}`}>Open</Link>} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {confirmDelete ? (
        <DeleteSourceDialog
          name={confirmDelete.name}
          signing={confirmDelete.signingEnabled}
          busy={remove.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            const target = confirmDelete;
            setConfirmDelete(null);
            void run(() => remove.mutateAsync(target.id), `${target.name} deleted.`);
          }}
        />
      ) : null}
      <p className="muted">API keys and HMAC secrets are shown only once, when they are created or regenerated. Bold IDP stores only a hash of each key.</p>
    </>
  );
}
