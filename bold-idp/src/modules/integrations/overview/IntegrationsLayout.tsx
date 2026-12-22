import { NavLink, Outlet } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EMAIL_SOURCES_ENABLED } from '@/modules/integrations/email/emailSourcesFlag';
import { WATCHED_FOLDERS_ENABLED } from '@/modules/integrations/folders/watchedFoldersFlag';
import { SFTP_SOURCES_ENABLED } from '@/modules/integrations/sftp/sftpSourcesFlag';
import { API_SOURCES_ENABLED } from '@/modules/integrations/api-sources/apiSourcesFlag';
import { EXPORTS_ENABLED } from '@/features/review-workspace/fieldReview/exportsFlag';
import { totalsByChannel, type HealthTotals, type SourceChannel } from './integrationHealth';
import { useHasQueryClient, useIntegrationHealth } from './useIntegrationHealth';
import './integrationsOverview.css';

type NavItem = { to: string; label: string; channel?: SourceChannel; end?: boolean };

const SOURCE_ITEMS: NavItem[] = [
  ...(EMAIL_SOURCES_ENABLED ? [{ to: AppRoutes.integrationsEmailSources, label: 'Email', channel: 'email' as const }] : []),
  ...(WATCHED_FOLDERS_ENABLED ? [{ to: AppRoutes.integrationsWatchedFolders, label: 'Watched folders', channel: 'folders' as const }] : []),
  ...(SFTP_SOURCES_ENABLED ? [{ to: AppRoutes.integrationsSftpSources, label: 'SFTP', channel: 'sftp' as const }] : []),
  ...(API_SOURCES_ENABLED ? [{ to: AppRoutes.integrationsApiSources, label: 'REST API', channel: 'api' as const }] : []),
];

/** Planned source types, shown so the roadmap that the Integrations page used to list stays visible. */
const COMING_SOON = ['SharePoint', 'Cloud storage'];

const DELIVERY_ITEMS: NavItem[] = [
  { to: AppRoutes.integrationsDestinations, label: 'Destinations' },
  ...(EXPORTS_ENABLED ? [{ to: AppRoutes.integrationsDeliveries, label: 'Deliveries' }] : []),
];

function Count({ totals }: { totals?: HealthTotals }) {
  if (!totals || totals.total === 0) return null;
  if (totals.attention > 0) {
    return (
      <span className="e-badge e-badge-danger e-badge-pill int-nav__badge" aria-label={`${totals.attention} of ${totals.total} need attention`}>
        {totals.attention}
      </span>
    );
  }
  return <span className="e-badge e-badge-light e-badge-pill int-nav__badge" aria-label={`${totals.total} sources`}>{totals.total}</span>;
}

function Item({ item, totals }: { item: NavItem; totals?: HealthTotals }) {
  return (
    <li>
      <NavLink to={item.to} end={item.end} className={({ isActive }) => `int-nav__link${isActive ? ' int-nav__link--active' : ''}`}>
        <span>{item.label}</span>
        <Count totals={totals} />
      </NavLink>
    </li>
  );
}

function Nav({ byChannel }: { byChannel?: Record<SourceChannel, HealthTotals> }) {
  return (
    <nav className="int-nav" aria-label="Integrations navigation">
      <p className="int-nav__group">Sources</p>
      <ul>
        <Item item={{ to: AppRoutes.integrations, label: 'All sources', end: true }} />
      </ul>
      {SOURCE_ITEMS.length > 0 ? (
        <>
          <ul>
            {SOURCE_ITEMS.map((item) => <Item key={item.to} item={item} totals={item.channel ? byChannel?.[item.channel] : undefined} />)}
            {COMING_SOON.map((label) => (
              <li key={label}>
                <span className="int-nav__link int-nav__link--soon" aria-disabled="true">
                  <span>{label}</span>
                  <span className="int-nav__soon">Coming soon</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="int-nav__group">Delivery</p>
      <ul>
        {DELIVERY_ITEMS.map((item) => <Item key={item.to} item={item} />)}
      </ul>
      <p className="int-nav__group">Settings</p>
      <ul>
        <Item item={{ to: AppRoutes.integrationsEnvironmentVariables, label: 'Environment variables' }} />
      </ul>
    </nav>
  );
}

function NavWithHealth() {
  const health = useIntegrationHealth();
  return <Nav byChannel={totalsByChannel(health.rows)} />;
}

/**
 * Wraps every Integrations page with one side navigation, which replaces the pages' own route tabs.
 * On narrow screens the navigation moves above the page instead of beside it.
 */
export function IntegrationsLayout() {
  const hasClient = useHasQueryClient();
  return (
    <div className="int-layout">
      {hasClient ? <NavWithHealth /> : <Nav />}
      <div className="int-layout__main">
        <Outlet />
      </div>
    </div>
  );
}
