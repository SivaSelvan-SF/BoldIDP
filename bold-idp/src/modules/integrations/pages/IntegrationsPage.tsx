import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EXPORTS_ENABLED } from '@/features/review-workspace/fieldReview/exportsFlag';

const SOURCES = ['Upload', 'Email (Future)', 'SharePoint (Future)', 'Cloud Storage (Future)'];
const DELIVERY_ITEMS = ['Export Job Status', 'Retry Failed Deliveries', 'Delivery History'];
const DESTINATIONS = ['REST API', 'Database', 'CSV Export', 'Enterprise Connectors'];

function PlannedCard({ title, description, items }: { title: string; description: string; items: string[] }) {
  return (
    <section className="card integrations-card" aria-labelledby={`integrations-${title}`}>
      <h2 id={`integrations-${title}`}>{title}</h2>
      <p className="muted">{description}</p>
      <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
      <p className="integrations-card__footer"><span className="pill p-warn">Coming Soon</span></p>
    </section>
  );
}

export function IntegrationsPage() {
  return (
    <>
      <div className="ph">
        <div>
          <h1>Integrations</h1>
          <p className="sub">Manage document sources, export destinations and delivery operations.</p>
        </div>
      </div>

      <div className="integrations-cards">
        <PlannedCard title="Sources" description="Configure how documents enter the platform." items={SOURCES} />
        <PlannedCard title="Destinations" description="Configure where processed results are delivered." items={DESTINATIONS} />
        <section className="card integrations-card" aria-labelledby="integrations-Deliveries">
          <h2 id="integrations-Deliveries">Deliveries</h2>
          <p className="muted">Track export jobs, retries and delivery execution.</p>
          <ul>{DELIVERY_ITEMS.map((item) => <li key={item}>{item}</li>)}</ul>
          <p className="integrations-card__footer">
            {EXPORTS_ENABLED ? <Link className="button primary" to={AppRoutes.integrationsDeliveries}>Open Deliveries</Link> : <span className="pill p-warn">Coming Soon</span>}
          </p>
        </section>
      </div>
    </>
  );
}
