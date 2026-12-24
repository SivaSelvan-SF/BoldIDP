import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

export function SessionExpiredPage() {
  return (
    <div className="panel card login-card">
      <h1>Session Expired</h1>
      <p className="muted">Your session is no longer available. Please sign in again.</p>
      <Link to={AppRoutes.login}>Go to Login</Link>
    </div>
  );
}
