import { useContext } from 'react';
import { QueryClientContext, useQuery } from '@tanstack/react-query';
import { EMAIL_SOURCES_ENABLED } from '@/modules/integrations/email/emailSourcesFlag';
import { WATCHED_FOLDERS_ENABLED } from '@/modules/integrations/folders/watchedFoldersFlag';
import { SFTP_SOURCES_ENABLED } from '@/modules/integrations/sftp/sftpSourcesFlag';
import { API_SOURCES_ENABLED } from '@/modules/integrations/api-sources/apiSourcesFlag';
import { fetchEmailSources } from '@/modules/integrations/email/emailSourcesApi';
import { fetchFolderSources } from '@/modules/integrations/folders/watchedFoldersApi';
import { fetchSftpSources } from '@/modules/integrations/sftp/sftpSourcesApi';
import { fetchApiSources } from '@/modules/integrations/api-sources/apiSourcesApi';
import { emailSourceKeys } from '@/modules/integrations/email/useEmailSources';
import { folderSourceKeys } from '@/modules/integrations/folders/useWatchedFolders';
import { sftpSourceKeys } from '@/modules/integrations/sftp/useSftpSources';
import { apiSourceKeys } from '@/modules/integrations/api-sources/useApiSources';
import { toHealthRows, type SourceChannel, type SourceHealthRow } from './integrationHealth';

/** Same interval as the source pages, so the overview and the pages share one cache entry per list. */
const POLL_MS = 30_000;

export type IntegrationHealth = {
  rows: SourceHealthRow[];
  isLoading: boolean;
  /** Channels whose list could not be loaded. */
  failed: SourceChannel[];
  /** Every enabled channel failed, so there is nothing to show. */
  allFailed: boolean;
  enabledChannels: SourceChannel[];
  updatedAt: number;
  isFetching: boolean;
  refetch: () => void;
};

/** True when a QueryClientProvider is above this component (some tests render pages without one). */
export function useHasQueryClient(): boolean {
  return useContext(QueryClientContext) !== undefined;
}

/**
 * Reads the four source lists with the keys and fetchers the source pages already use.
 * A channel that is switched off by its feature flag is never requested.
 */
export function useIntegrationHealth(): IntegrationHealth {
  const email = useQuery({ queryKey: emailSourceKeys.list, queryFn: fetchEmailSources, refetchInterval: POLL_MS, enabled: EMAIL_SOURCES_ENABLED });
  const folders = useQuery({ queryKey: folderSourceKeys.list, queryFn: fetchFolderSources, refetchInterval: POLL_MS, enabled: WATCHED_FOLDERS_ENABLED });
  const sftp = useQuery({ queryKey: sftpSourceKeys.list, queryFn: fetchSftpSources, refetchInterval: POLL_MS, enabled: SFTP_SOURCES_ENABLED });
  const api = useQuery({ queryKey: apiSourceKeys.list, queryFn: fetchApiSources, refetchInterval: POLL_MS, enabled: API_SOURCES_ENABLED });

  const channels: Array<[SourceChannel, boolean, typeof email | typeof folders | typeof sftp | typeof api]> = [
    ['email', EMAIL_SOURCES_ENABLED, email],
    ['folders', WATCHED_FOLDERS_ENABLED, folders],
    ['sftp', SFTP_SOURCES_ENABLED, sftp],
    ['api', API_SOURCES_ENABLED, api],
  ];
  const enabled = channels.filter(([, on]) => on);
  const failed = enabled.filter(([, , q]) => q.isError && q.data === undefined).map(([c]) => c);

  return {
    rows: toHealthRows({ email: email.data, folders: folders.data, sftp: sftp.data, api: api.data }),
    isLoading: enabled.some(([, , q]) => q.isPending && q.fetchStatus !== 'idle'),
    failed,
    allFailed: enabled.length > 0 && failed.length === enabled.length,
    enabledChannels: enabled.map(([c]) => c),
    updatedAt: Math.max(0, ...enabled.map(([, , q]) => q.dataUpdatedAt)),
    isFetching: enabled.some(([, , q]) => q.isFetching),
    refetch: () => {
      for (const [, , q] of enabled) void q.refetch();
    },
  };
}
