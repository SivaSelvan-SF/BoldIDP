import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

type PlaceholderPageProps = {
  title: string;
  description: string;
};

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div className="panel card placeholder-page">
      <div className="badge">Foundation Shell</div>
      <h1>{title}</h1>
      <p className="muted">{description}</p>
      <div className="divider" />
      <Link className="button secondary" to={AppRoutes.dashboard}>Return to Dashboard</Link>
    </div>
  );
}
