import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EMAIL_SOURCES_ENABLED } from '@/modules/integrations/email/emailSourcesFlag';
import { SFTP_SOURCES_ENABLED } from '@/modules/integrations/sftp/sftpSourcesFlag';
import { API_SOURCES_ENABLED } from '@/modules/integrations/api-sources/apiSourcesFlag';
import { EXPORTS_ENABLED } from '@/features/review-workspace/fieldReview/exportsFlag';
import { totalsByChannel, type HealthTotals, type SourceChannel } from './integrationHealth';
import { useHasQueryClient, useIntegrationHealth } from './useIntegrationHealth';
import './integrationsOverview.css';

type NavItem = { to: string; label: string; channel?: SourceChannel; end?: boolean };

const SOURCE_ITEMS: NavItem[] = [
  ...(EMAIL_SOURCES_ENABLED ? [{ to: AppRoutes.integrationsEmailSources, label: 'Email', channel: 'email' as const }] : []),
  ...(SFTP_SOURCES_ENABLED ? [{ to: AppRoutes.integrationsSftpSources, label: 'SFTP', channel: 'sftp' as const }] : []),
  ...(API_SOURCES_ENABLED ? [{ to: AppRoutes.integrationsApiSources, label: 'REST API', channel: 'api' as const }] : []),
];

/** Planned source types, shown so the roadmap that the Integrations page used to list stays visible. */
const COMING_SOON = ['SharePoint', 'Cloud Storage'];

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
        <Item item={{ to: AppRoutes.integrations, label: 'All Sources', end: true }} />
      </ul>
      {SOURCE_ITEMS.length > 0 ? (
        <>
          <ul>
            {SOURCE_ITEMS.map((item) => <Item key={item.to} item={item} totals={item.channel ? byChannel?.[item.channel] : undefined} />)}
            {COMING_SOON.map((label) => (
              <li key={label}>
                <span className="int-nav__link int-nav__link--soon" aria-disabled="true">
                  <span>{label}</span>
                  <span className="int-nav__soon">Coming Soon</span>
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
        <Item item={{ to: AppRoutes.integrationsEnvironmentVariables, label: 'Environment Variables' }} />
      </ul>
    </nav>
  );
}

type SelectGroup = { label: string; items: Array<{ to?: string; label: string; end?: boolean; soon?: boolean }> };

function selectGroups(): SelectGroup[] {
  return [
    {
      label: 'Sources',
      items: [
        { to: AppRoutes.integrations, label: 'All Sources', end: true },
        ...SOURCE_ITEMS.map((item) => ({ to: item.to, label: item.label })),
        ...COMING_SOON.map((label) => ({ label, soon: true })),
      ],
    },
    { label: 'Delivery', items: DELIVERY_ITEMS.map((item) => ({ to: item.to, label: item.label })) },
    { label: 'Settings', items: [{ to: AppRoutes.integrationsEnvironmentVariables, label: 'Environment Variables' }] },
  ];
}

/**
 * Tablet and phone (1100px and below): the side navigation is replaced by one compact selector above the page. It shows
 * the current section and a dropdown arrow; the list keeps the same groups, marks the current item, shows the Coming Soon
 * items as disabled, and each choice is a normal link.
 */
function NavSelect() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const groups = selectGroups();
  const all = groups.flatMap((group) => group.items);
  const isCurrent = (item: SelectGroup['items'][number]) => Boolean(item.to) && (item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`));
  const current = all.find(isCurrent);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: MouseEvent) => { if (!wrapRef.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      wrapRef.current?.querySelector<HTMLElement>('.int-select__button')?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className="int-select" ref={wrapRef}>
      <button type="button" className="int-select__button" aria-haspopup="true" aria-expanded={open} aria-label={`Integrations section: ${current?.label ?? 'All Sources'}`} onClick={() => setOpen((value) => !value)}>
        <span>{current?.label ?? 'All Sources'}</span>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open ? (
        <div className="int-select__menu" role="group" aria-label="Integrations navigation">
          {groups.map((group) => (
            <div key={group.label} className="int-select__group">
              <p className="int-nav__group">{group.label}</p>
              {group.items.map((item) => (item.soon || !item.to ? (
                <span key={item.label} className="int-select__item int-select__item--soon" aria-disabled="true">
                  <span>{item.label}</span>
                  <span className="int-nav__soon">Coming Soon</span>
                </span>
              ) : (
                <NavLink key={item.to} to={item.to} end={item.end} className={`int-select__item${isCurrent(item) ? ' int-select__item--active' : ''}`} aria-current={isCurrent(item) ? 'page' : undefined}>
                  <span>{item.label}</span>
                </NavLink>
              )))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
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
      <NavSelect />
      {hasClient ? <NavWithHealth /> : <Nav />}
      <div className="int-layout__main">
        <Outlet />
      </div>
    </div>
  );
}
