import { Link } from 'react-router-dom';
import { OverflowTabs } from '@/shared/components/OverflowTabs';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EMAIL_SOURCES_ENABLED } from '@/modules/integrations/email/emailSourcesFlag';
import { SFTP_SOURCES_ENABLED } from '@/modules/integrations/sftp/sftpSourcesFlag';
import { API_SOURCES_ENABLED } from '@/modules/integrations/api-sources/apiSourcesFlag';

export type SourceTabKey = 'email' | 'sftp' | 'api';

export function IntegrationSourcesTabs({ current }: { current: SourceTabKey }) {
  const all: Array<{ key: SourceTabKey; label: string; to: string; enabled: boolean }> = [
    { key: 'email', label: 'Email Sources', to: AppRoutes.integrationsEmailSources, enabled: EMAIL_SOURCES_ENABLED },
    { key: 'sftp', label: 'SFTP Sources', to: AppRoutes.integrationsSftpSources, enabled: SFTP_SOURCES_ENABLED },
    { key: 'api', label: 'REST API Sources', to: AppRoutes.integrationsApiSources, enabled: API_SOURCES_ENABLED },
  ];
  const tabs = all.filter((t) => t.enabled);

  if (tabs.length === 0) return null;

  return (
    <OverflowTabs className="tabs int-route-tabs" aria-label="Source types">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          role="tab"
          to={tab.to}
          aria-selected={current === tab.key}
          className="tabs__link"
        >
          {tab.label}
        </Link>
      ))}
    </OverflowTabs>
  );
}
