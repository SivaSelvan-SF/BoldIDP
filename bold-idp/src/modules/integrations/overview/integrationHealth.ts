import { AppRoutes } from '@/app/routing/RouteConstants';
import type { EmailSourceDto } from '@/modules/integrations/email/emailSourcesApi';
import type { FolderSourceDto } from '@/modules/integrations/folders/watchedFoldersApi';
import type { SftpSourceDto } from '@/modules/integrations/sftp/sftpSourcesApi';
import type { ApiSourceDto } from '@/modules/integrations/api-sources/apiSourcesApi';

export type SourceChannel = 'email' | 'folders' | 'sftp' | 'api';

/** ok = working, attention = needs a person, paused = switched off, draft = saved but never started. */
export type SourceHealth = 'ok' | 'attention' | 'paused' | 'draft';

export type SourceHealthRow = {
  key: string;
  id: string;
  name: string;
  channel: SourceChannel;
  channelLabel: string;
  health: SourceHealth;
  statusLabel: string;
  detail: string | null;
  lastActivityOn: string | null;
  to: string;
};

export const CHANNEL_LABELS: Record<SourceChannel, string> = {
  email: 'Email',
  folders: 'Watched folder',
  sftp: 'SFTP',
  api: 'REST API',
};

export const CHANNEL_ROUTES: Record<SourceChannel, string> = {
  email: AppRoutes.integrationsEmailSources,
  folders: AppRoutes.integrationsWatchedFolders,
  sftp: AppRoutes.integrationsSftpSources,
  api: AppRoutes.integrationsApiSources,
};

const row = (channel: SourceChannel, base: Omit<SourceHealthRow, 'key' | 'channel' | 'channelLabel' | 'to'> & { to?: string }): SourceHealthRow => ({
  ...base,
  key: `${channel}:${base.id}`,
  channel,
  channelLabel: CHANNEL_LABELS[channel],
  to: base.to ?? CHANNEL_ROUTES[channel],
});

/** Email and watched folders share the Active / Paused / NeedsAttention statuses. */
function mailOrFolder(channel: 'email' | 'folders', s: EmailSourceDto | FolderSourceDto): SourceHealthRow {
  const health: SourceHealth = s.status === 'NeedsAttention' ? 'attention' : s.status === 'Paused' ? 'paused' : 'ok';
  const statusLabel = s.status === 'NeedsAttention' ? 'Needs attention' : s.status;
  return row(channel, {
    id: s.id, name: s.name, health, statusLabel,
    detail: health === 'attention' ? s.connectionError ?? null : null,
    lastActivityOn: s.lastCheckedOn ?? null,
  });
}

function sftp(s: SftpSourceDto): SourceHealthRow {
  const health: SourceHealth =
    s.status === 'Error' || s.status === 'Warning' ? 'attention' : s.status === 'Paused' ? 'paused' : s.status === 'Draft' ? 'draft' : 'ok';
  return row('sftp', {
    id: s.id, name: s.name, health, statusLabel: s.status,
    detail: health === 'attention' ? s.lastError ?? null : null,
    lastActivityOn: s.lastCheckedOn ?? null,
  });
}

function api(s: ApiSourceDto): SourceHealthRow {
  const rejected = s.rejected24h ?? 0;
  const health: SourceHealth = !s.enabled ? 'paused' : rejected > 0 ? 'attention' : 'ok';
  return row('api', {
    id: s.id, name: s.name, health,
    statusLabel: !s.enabled ? 'Disabled' : 'Enabled',
    detail: s.enabled && rejected > 0 ? `${rejected} ${rejected === 1 ? 'request' : 'requests'} rejected in the last 24 hours` : null,
    lastActivityOn: s.lastReceivedOn ?? null,
    to: AppRoutes.integrationsApiSourceDetail.replace(':sourceId', encodeURIComponent(s.id)),
  });
}

export type SourceLists = {
  email?: EmailSourceDto[];
  folders?: FolderSourceDto[];
  sftp?: SftpSourceDto[];
  api?: ApiSourceDto[];
};

const ORDER: Record<SourceHealth, number> = { attention: 0, draft: 1, ok: 2, paused: 3 };

/** One list of every source, those that need a person first, then by name. */
export function toHealthRows(lists: SourceLists): SourceHealthRow[] {
  const rows = [
    ...(lists.email ?? []).map((s) => mailOrFolder('email', s)),
    ...(lists.folders ?? []).map((s) => mailOrFolder('folders', s)),
    ...(lists.sftp ?? []).map(sftp),
    ...(lists.api ?? []).map(api),
  ];
  return rows.sort((a, b) => ORDER[a.health] - ORDER[b.health] || a.name.localeCompare(b.name));
}

export type HealthTotals = Record<SourceHealth, number> & { total: number };

export function healthTotals(rows: SourceHealthRow[]): HealthTotals {
  const totals: HealthTotals = { total: rows.length, ok: 0, attention: 0, paused: 0, draft: 0 };
  for (const r of rows) totals[r.health] += 1;
  return totals;
}

export function totalsByChannel(rows: SourceHealthRow[]): Record<SourceChannel, HealthTotals> {
  const empty = (): HealthTotals => ({ total: 0, ok: 0, attention: 0, paused: 0, draft: 0 });
  const out: Record<SourceChannel, HealthTotals> = { email: empty(), folders: empty(), sftp: empty(), api: empty() };
  for (const r of rows) {
    out[r.channel].total += 1;
    out[r.channel][r.health] += 1;
  }
  return out;
}
