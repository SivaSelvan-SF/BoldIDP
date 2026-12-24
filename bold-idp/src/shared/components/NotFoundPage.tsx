import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

export function NotFoundPage() {
  return (
    <main className="status-main">
    <div className="panel card placeholder-page status-page">
      <h1>Page Not Found</h1>
      <p className="muted">The page you are looking for does not exist or has moved.</p>
      <Link className="button secondary" to={AppRoutes.dashboard}>Return to Dashboard</Link>
    </div>
    </main>
  );
}
