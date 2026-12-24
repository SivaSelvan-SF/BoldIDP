import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { AppGrid, AppPage, AppToolbar } from '@/shared/components/Shell';
import { Badge } from '@/shared/components/SyncfusionWrappers';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearProcessingStatus, loadProcessingStatus } from '../processingStatusSlice';
import { selectProcessingStatusError, selectProcessingStatusLoading, selectProcessingStatusPageModel, selectProcessingStatusRefreshing } from '../processingStatusSelectors';
import { LifecycleSummaryCard } from '../components/LifecycleSummaryCard';
import { ProgressTimeline } from '../components/ProgressTimeline';
import { ProcessingMetricsGrid } from '../components/ProcessingMetricsGrid';
import { ToastComponent } from '../components/ToastComponent';

export function ProcessingStatusPage() {
  const dispatch = useAppDispatch();
  const { documentId } = useParams<{ documentId: string }>();
  const page = useAppSelector(selectProcessingStatusPageModel);
  const loading = useAppSelector(selectProcessingStatusLoading);
  const refreshing = useAppSelector(selectProcessingStatusRefreshing);
  const error = useAppSelector(selectProcessingStatusError);

  useEffect(() => {
    if (!documentId) {
      return;
    }

    void dispatch(loadProcessingStatus(documentId));
    const timer = window.setInterval(() => {
      void dispatch(loadProcessingStatus(documentId));
    }, 30_000);

    return () => {
      window.clearInterval(timer);
      dispatch(clearProcessingStatus());
    };
  }, [dispatch, documentId]);

  if (!documentId) {
    return (
      <AppPage>
        <ToastComponent tone="danger" title="Processing Status Unavailable" description="A document identifier is required to open this screen." />
      </AppPage>
    );
  }

  return (
    <AppPage>
      <AppToolbar>
        <div className="page-header">
          <div>
            <p className="eyebrow">Document Lifecycle</p>
            <h1>Processing Status</h1>
            <p className="muted">Monitor the current lifecycle stage, metrics, and downstream actions.</p>
          </div>
          <div className="page-header__meta">
            <Badge tone="neutral">{documentId}</Badge>
            <Link className="button secondary" to={AppRoutes.documentsRepository}>
              Back to Repository
            </Link>
          </div>
        </div>
      </AppToolbar>

      {error ? <ToastComponent tone="danger" title="Unable to Refresh Processing Status" description={error} /> : null}
      {loading ? <ToastComponent tone="brand" title="Loading Processing Status" description="Fetching the latest lifecycle snapshot." /> : null}
      {refreshing ? <ToastComponent tone="neutral" title="Refreshing Processing Status" description="Updating the status snapshot in the background." /> : null}

      {page ? (
        <AppGrid>
          <div className="processing-status__layout">
            <div className="processing-status__primary">
              <LifecycleSummaryCard page={page} onRefresh={() => void dispatch(loadProcessingStatus(documentId))} refreshing={refreshing} />
              <ProcessingMetricsGrid metrics={page.metrics} />
            </div>
            <div className="processing-status__secondary">
              <ProgressTimeline stages={page.stages} documentId={page.documentId} />
              <div className="processing-status__notes panel card">
                <div className="processing-status__notes-header">
                  <div>
                    <p className="eyebrow">Processing Notes</p>
                    <h3>Latest Events</h3>
                  </div>
                </div>
                <ul className="processing-status__message-list">
                  {page.messages.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </AppGrid>
      ) : null}
    </AppPage>
  );
}
