import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

export function ServerErrorPage() {
  return (
    <main className="status-main">
    <div className="panel card placeholder-page status-page" role="alert">
      <h1>Server Error</h1>
      <p className="muted">Something went wrong on our side. Try again in a moment.</p>
      <Link className="button secondary" to={AppRoutes.dashboard}>Return to Dashboard</Link>
    </div>
    </main>
  );
}
