import { LineChart } from '@/shared/reference/ReferenceVisuals';
import { MONITOR_REFRESH_MS, useMonitorOverview, useSchemaHealth, useTimeseries } from '@/modules/monitoring/useMonitoringQueries';
import type { SchemaHealthLabel } from '@/services/monitor.service';
import { CardError, ChartCard } from '@/modules/monitoring/components/MetricCards';
import { bucketLabels, formatRate, formatTime, STP_TOOLTIP } from '@/modules/monitoring/format';
import type { TimeseriesMetric } from '@/services/analytics.service';

function SixHourChart({ metric, title }: { metric: TimeseriesMetric; title: string }) {
  const series = useTimeseries(metric, '6h', { refetchInterval: MONITOR_REFRESH_MS });
  const points = series.data?.points ?? [];
  return (
    <ChartCard title={title} loading={series.isPending} error={series.isError ? series.error : null} empty={points.length === 0} emptyText="No data in the last 6 hours." onRetry={() => series.refetch()}>
      <LineChart values={points.map((p) => p.value)} labels={bucketLabels(points.map((p) => p.bucket), 'hour')} />
    </ChartCard>
  );
}

const HEALTH_LABELS: Record<SchemaHealthLabel, { text: string; pill: string }> = {
  Healthy: { text: '🟢 Healthy', pill: 'p-ok' },
  NeedsAttention: { text: '🟡 Needs Attention', pill: 'p-warn' },
  Unhealthy: { text: '🔴 Unhealthy', pill: 'p-bad' },
  InsufficientData: { text: '⚪ Insufficient Data', pill: 'p-n' },
};

/** Monitor > Overview (R6): one row per schema, health pill, row opens Transactions, 3 charts, refreshed every 30 s. */
export function OverviewTab({ onOpenSchema }: { onOpenSchema: (schema: string) => void }) {
  const overview = useMonitorOverview();
  const schemaHealth = useSchemaHealth();
  const healthByName = new Map((schemaHealth.data ?? []).map((h) => [h.schemaName, h]));

  return (
    <>
      {overview.isPending ? <div className="skel" style={{ height: 120 }} aria-busy="true" /> : overview.isError ? (
        <div className="card"><CardError error={overview.error} onRetry={() => overview.refetch()} label="The overview" /></div>
      ) : (
        <>
          <p className="note" role="status" style={{ marginTop: 0 }}>Last updated {formatTime(overview.data.generatedAt)}. Refreshes every 30 seconds.</p>
          {overview.data.rows.length === 0 ? <p className="muted" role="status">No enabled schemas.</p> : (
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th>Schema</th><th>Type</th><th className="num">Queue / Hour</th>
                    <th className="num" title={STP_TOOLTIP}>STP Rate</th><th className="num">Accuracy</th><th>Health</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.data.rows.map((row) => {
                    const canOpen = row.kind === 'Process';
                    const reviewed = canOpen ? healthByName.get(row.schemaName) : undefined;
                    return (
                      <tr key={`${row.kind}-${row.schemaName}`}>
                        <td>
                          {canOpen
                            ? <button type="button" className="link" onClick={() => onOpenSchema(row.schemaName)}><b>{row.schemaName}</b></button>
                            : <b>{row.schemaName}</b>}
                        </td>
                        <td>{row.kind}</td>
                        <td className="num">{row.queue} / {row.throughputPerHour}</td>
                        <td className="num" title={STP_TOOLTIP}>{formatRate(row.stpRate)}</td>
                        <td className="num" title={reviewed ? `${reviewed.reviewedDocuments} reviewed documents` : undefined}>{formatRate(reviewed ? reviewed.accuracy : row.accuracy)}</td>
                        <td>
                          {row.health === 'Stuck'
                            ? <span className="pill p-bad">Stuck, investigate</span>
                            : reviewed
                              ? <span className={`pill ${HEALTH_LABELS[reviewed.label].pill}`}>{HEALTH_LABELS[reviewed.label].text}</span>
                              : row.kind === 'Classification' && row.accuracy !== null
                                ? <span className="pill p-ok">Healthy</span>
                                : <span className={`pill ${HEALTH_LABELS.InsufficientData.pill}`}>{HEALTH_LABELS.InsufficientData.text}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      <div className="grid c3" style={{ marginTop: 16 }}>
        <SixHourChart metric="throughput" title="Throughput" />
        <SixHourChart metric="queue" title="Queue" />
        <SixHourChart metric="duration" title="Average Duration (s)" />
      </div>
    </>
  );
}
