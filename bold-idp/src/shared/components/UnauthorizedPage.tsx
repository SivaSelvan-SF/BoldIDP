import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

export function UnauthorizedPage() {
  return (
    <div className="panel card placeholder-page status-page" role="alert">
      <h1>Unauthorized</h1>
      <p className="muted">You do not have permission to view this screen.</p>
      <Link className="button secondary" to={AppRoutes.dashboard}>Return to Dashboard</Link>
    </div>
  );
}
