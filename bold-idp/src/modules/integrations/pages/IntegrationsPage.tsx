import { EMAIL_SOURCES_ENABLED } from '@/modules/integrations/email/emailSourcesFlag';
import { WATCHED_FOLDERS_ENABLED } from '@/modules/integrations/folders/watchedFoldersFlag';
import { API_SOURCES_ENABLED } from '@/modules/integrations/api-sources/apiSourcesFlag';
import { SFTP_SOURCES_ENABLED } from '@/modules/integrations/sftp/sftpSourcesFlag';
import { IntegrationsOverview } from '@/modules/integrations/overview/IntegrationsOverview';
import { useHasQueryClient } from '@/modules/integrations/overview/useIntegrationHealth';

const ANY_SOURCE_ENABLED = EMAIL_SOURCES_ENABLED || WATCHED_FOLDERS_ENABLED || SFTP_SOURCES_ENABLED || API_SOURCES_ENABLED;

/**
 * All sources: the health of every configured source. Links to each source type, Destinations, Deliveries and
 * Environment variables are in the Integrations side navigation (IntegrationsLayout).
 */
export function IntegrationsPage() {
  // The health overview reads live data, so it needs the app's query client (some tests render this page without one).
  const showOverview = useHasQueryClient();

  return (
    <>
      <div className="ph">
        <div>
          <h1>Integrations</h1>
          <p className="sub">Manage document sources and export destinations.</p>
        </div>
      </div>

      {!ANY_SOURCE_ENABLED ? (
        <section className="card integrations-card">
          <p className="muted">No source types are switched on.</p>
        </section>
      ) : showOverview ? (
        <IntegrationsOverview />
      ) : null}
    </>
  );
}
