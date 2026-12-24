type StateProps = {
  title: string;
  description?: string;
};

export function LoadingState({ title, description }: StateProps) {
  return (
    <div className="panel card">
      <strong>{title}</strong>
      {description ? <p className="muted">{description}</p> : null}
    </div>
  );
}

export function EmptyState({ title, description }: StateProps) {
  return (
    <div className="panel card">
      <strong>{title}</strong>
      {description ? <p className="muted">{description}</p> : null}
    </div>
  );
}

type ErrorStateProps = StateProps & {
  /** When given, a "Try Again" button is shown that calls it. */
  onRetry?: () => void;
};

export function ErrorState({ title, description, onRetry }: ErrorStateProps) {
  return (
    <div className="panel card state-error" role="alert">
      <strong>{title}</strong>
      {description ? <p className="muted">{description}</p> : null}
      {onRetry ? <button type="button" className="secondary-button" onClick={onRetry}>Try Again</button> : null}
    </div>
  );
}
