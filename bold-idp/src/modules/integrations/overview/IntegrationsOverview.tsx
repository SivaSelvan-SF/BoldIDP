import { Link, useNavigate } from 'react-router-dom';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { ColumnDirective, ColumnsDirective, GridComponent, Inject, Resize, Sort } from '@syncfusion/ej2-react-grids';
import { CHANNEL_LABELS, healthTotals, type SourceHealth, type SourceHealthRow } from './integrationHealth';
import { useIntegrationHealth } from './useIntegrationHealth';
import './integrationsOverview.css';

const PILL: Record<SourceHealth, string> = { ok: 'p-ok', attention: 'p-bad', paused: 'p-n', draft: 'p-n' };

const when = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—');

function StatusPill({ row }: { row: SourceHealthRow }) {
  return <span className={`pill ${PILL[row.health]}`}>{row.statusLabel}</span>;
}

function Kpi({ label, value, tone }: { label: string; value: number; tone?: 'attention' }) {
  return (
    <div className={`kpi int-overview__kpi${tone && value > 0 ? ` int-overview__kpi--${tone}` : ''}`}>
      <div className="value">{value}</div>
      <div className="label">{label}</div>
    </div>
  );
}

/**
 * Health of every configured source on one screen: totals, the sources that need a person, and a grid of all sources.
 * Read-only: every change still happens on the source's own page, with its existing dialogs and rules.
 */
export function IntegrationsOverview() {
  const navigate = useNavigate();
  const health = useIntegrationHealth();
  const totals = healthTotals(health.rows);
  const attention = health.rows.filter((r) => r.health === 'attention');

  if (health.enabledChannels.length === 0) return null;

  return (
    <section className="card int-overview" aria-labelledby="int-overview-title">
      <div className="int-overview__head">
        <div>
          <h2 id="int-overview-title">Source Health</h2>
          <p className="muted">
            Every source in one place.
            {health.updatedAt > 0 ? ` Updated ${new Date(health.updatedAt).toLocaleTimeString()}.` : null}
          </p>
        </div>
        <ButtonComponent type="button" cssClass="e-outline e-small int-overview__refresh" disabled={health.isFetching} onClick={health.refetch}>
          {health.isFetching ? 'Refreshing…' : 'Refresh'}
        </ButtonComponent>
      </div>

      {health.isLoading && health.rows.length === 0 ? (
        <p className="muted" aria-live="polite">Loading source health…</p>
      ) : health.allFailed ? (
        <div className="schema-editor__banner schema-editor__banner--error int-overview__error">
          <span>Source health could not be loaded. The source pages in the menu still work.</span>
          <ButtonComponent type="button" cssClass="e-small" onClick={health.refetch}>Try Again</ButtonComponent>
        </div>
      ) : (
        <>
          {health.failed.length > 0 ? (
            <p className="schema-editor__banner schema-editor__banner--warning">
              Could not load {health.failed.map((c) => CHANNEL_LABELS[c]).join(', ')} sources. The totals below leave them out.
            </p>
          ) : null}

          <div className="kpi-grid int-overview__kpis">
            <Kpi label="Sources" value={totals.total} />
            <Kpi label="Working" value={totals.ok} />
            <Kpi label="Needs Attention" value={totals.attention} tone="attention" />
            <Kpi label="Paused or Draft" value={totals.paused + totals.draft} />
          </div>

          {attention.length > 0 ? (
            <div className="int-overview__attention">
              <h3>Needs Attention</h3>
              <ul>
                {attention.map((r) => (
                  <li key={r.key}>
                    <div className="int-overview__attention-text">
                      <strong>{r.name}</strong> <span className="muted">{r.channelLabel}</span> <StatusPill row={r} />
                      {r.detail ? <div className="int-overview__detail">{r.detail}</div> : null}
                    </div>
                    <Link className="e-btn e-small e-outline" to={r.to} aria-label={`Review ${r.name}`}>Review</Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {health.rows.length === 0 ? (
            <p className="muted">No sources yet. Choose a source type in the menu to add the first one.</p>
          ) : (
            <div className="int-overview__grid" role="region" aria-label="All Sources">
              <GridComponent dataSource={health.rows} gridLines="Horizontal" allowSorting allowTextWrap>
                <ColumnsDirective>
                  <ColumnDirective field="name" headerText="Source" width="200" />
                  <ColumnDirective field="channelLabel" headerText="Type" width="130" />
                  <ColumnDirective field="statusLabel" headerText="Status" width="140" template={(r: SourceHealthRow) => <StatusPill row={r} />} />
                  <ColumnDirective field="detail" headerText="Details" template={(r: SourceHealthRow) => <span className="int-overview__detail">{r.detail ?? '—'}</span>} />
                  <ColumnDirective field="lastActivityOn" headerText="Last Activity" width="180" template={(r: SourceHealthRow) => <span>{when(r.lastActivityOn)}</span>} />
                  <ColumnDirective
                    headerText=""
                    width="100"
                    textAlign="Right"
                    allowSorting={false}
                    template={(r: SourceHealthRow) => (
                      <ButtonComponent type="button" cssClass="e-flat e-small" aria-label={`Open ${r.name}`} onClick={() => navigate(r.to)}>Open</ButtonComponent>
                    )}
                  />
                </ColumnsDirective>
                <Inject services={[Resize, Sort]} />
              </GridComponent>
            </div>
          )}
        </>
      )}
    </section>
  );
}
