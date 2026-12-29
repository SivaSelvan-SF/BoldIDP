import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { getDashboardDocuments, subscribeToDocumentRepositoryChanges } from '@/services/document.service';
import type { MockDocument } from '@/services/mockData';
import { ReactReduxContext } from 'react-redux';
import { countPipelineStages } from '../pipelineStages';
// HIDDEN (Integration module not complete): export UI is commented out, not removed. Re-enable together with the Integration module.
// import { EXPORT_STATUS_PRESENTATION, summarizeExports } from '@/features/review-workspace/fieldReview/exportStatus';
import { LineChart } from '@/shared/reference/ReferenceVisuals';
import { ErrorState, LoadingState } from '@/shared/components/StateViews';
import { countDocumentsPerDay } from '../documentsPerDay';
import { documentConfidence, formatConfidence } from '@/shared/metadata';
import { queueUploadFile } from '@/services/uploadIntent.service';
import { useNavigate } from 'react-router-dom';

/** "ReviewRequired" -> "Review Required", so the Home list reads like the Documents page badges. */
function statusLabel(status: unknown) {
  return typeof status === 'string' ? status.replace(/([a-z])([A-Z])/g, '$1 $2') : '';
}

// Same server value, same resolver and same formatter as the repository grid and the review queue.
function confidenceText(document: MockDocument) {
  const confidence = documentConfidence(document);
  return confidence === null ? 'Confidence not available' : `${formatConfidence(confidence)} confident`;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [documents, setDocuments] = useState<MockDocument[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pipelineCounts = useMemo(() => countPipelineStages(documents ?? []), [documents]);
  // const exportSummary = useMemo(() => summarizeExports((documents ?? []) as Array<{ exportStatus?: unknown }>), [documents]);

  // Read from the signed-in session. The page also renders without a store (isolated tests), so the lookup is optional.
  const userName = (useContext(ReactReduxContext)?.store.getState() as { auth?: { user?: { userName?: string } } } | undefined)?.auth?.user?.userName;
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isActive = true;

    const loadDocuments = () => {
      getDashboardDocuments()
        .then((items) => {
          if (isActive) {
            setDocuments(items);
            setError(null);
          }
        })
        .catch((fetchError) => {
          if (isActive) {
            setError(fetchError instanceof Error ? fetchError.message : 'Failed to load dashboard');
          }
        });
    };

    loadDocuments();
    const unsubscribe = subscribeToDocumentRepositoryChanges(loadDocuments);

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [reloadKey]);

  if (error) {
    return <ErrorState title="Dashboard unavailable" description={error} onRetry={() => { setError(null); setReloadKey((key) => key + 1); }} />;
  }

  if (!documents) {
    return <LoadingState title="Loading dashboard" description="Fetching documents and workflow status." />;
  }

  const handleUploadFile = (file?: File | null) => {
    if (!file) return;
    queueUploadFile(file);
    navigate(AppRoutes.documentsUpload);
  };

  const totalDocuments = documents.length;
  const completedCount = documents.filter((document) => (document.documentStatus ?? document.status) === 'Completed').length;
  const reviewCount = documents.filter((document) => (document.documentStatus ?? document.status) !== 'Completed').length;
  const failedCount = documents.filter((document) => (document.documentStatus ?? document.status) === 'Failed').length;
  const processingCount = documents.filter((document) => (document.documentStatus ?? document.status) === 'Processing').length;
  const dailyCounts = countDocumentsPerDay(documents);
  const hasDailyActivity = dailyCounts.some((day) => day.count > 0);
  const straightThroughRate = totalDocuments ? Math.round((completedCount / totalDocuments) * 100) : 0;

  return (
    <>
      <div className="ph">
        <div>
          <h1>{userName ? `Welcome, ${userName}` : 'Welcome'}</h1>
          <p className="sub">Here is what needs your attention today.</p>
        </div>
      </div>

      <div className="grid k4" style={{ marginBottom: 14 }}>
        <div className="card kpi">
          <div className="l">Documents today</div>
          <div className="v">{totalDocuments}</div>
          <div className="d up">▲ {Math.max(1, totalDocuments)} uploaded in the active repository</div>
        </div>
        <div className="card kpi">
          <div className="l">Straight-through rate</div>
          <div className="v">{straightThroughRate}%</div>
          <div className="d up">▲ {completedCount} completed without review</div>
        </div>
        <div className="card kpi">
          <div className="l">Waiting for review</div>
          <div className="v">{reviewCount}</div>
          <div className="d" style={{ color: 'var(--muted)' }}>About {reviewCount * 3} min of work</div>
        </div>
        <div className="card kpi">
          <div className="l">Average time to complete</div>
          <div className="v">{Math.max(1, Math.round((processingCount + reviewCount) * 18))}s</div>
          <div className="d up">▼ {failedCount} failed, {processingCount} processing</div>
        </div>
      </div>

      <div className="grid c2" style={{ marginBottom: 14 }}>
        <div
          className="drop"
          data-act="upload"
          tabIndex={0}
          role="button"
          onClick={() => fileInputRef.current?.click()}
          onDragEnter={(event) => event.preventDefault()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            handleUploadFile(event.dataTransfer.files?.[0] ?? null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              fileInputRef.current?.click();
            }
          }}
        >
          <svg className="i" viewBox="0 0 24 24" style={{ width: 28, height: 28 }} aria-hidden="true"><path d="M12 16V4M6 10l6-6 6 6M4 20h16" /></svg>
          <b>Drop documents here or click to upload</b>
          PDF, JPG, PNG. Bold IDP picks the document type automatically.
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            style={{ display: 'none' }}
            onChange={(event) => handleUploadFile(event.target.files?.[0] ?? null)}
          />
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h2>Pipeline right now</h2>
        <div className="flow">
          {pipelineCounts.flatMap((item, index) => {
            const stageLink = (
              <Link
                to={`${AppRoutes.documentsRepository}?status=${item.filter}`}
                className="stage"
                key={item.key}
                aria-pressed={item.count > 0}
                aria-label={`${item.label}: ${item.count} documents`}
                style={item.tone === 'danger' && item.count > 0 ? { color: 'var(--danger, #b42318)' } : undefined}
              >
                <b>{item.count}</b>
                <span>{item.label}</span>
              </Link>
            );

            return index < pipelineCounts.length - 1
              ? [stageLink, <span key={`${item.key}-arrow`} className="arrow">›</span>]
              : [stageLink];
          })}
        </div>
      </div>

      {/* HIDDEN (Integration module not complete): export status summary
      <div className="card" style={{ marginBottom: 14 }}>
        <h2>Export status</h2>
        <div className="flow" aria-label="Export summary">
          {(['Queued', 'Exporting', 'Exported', 'ExportFailed'] as const).map((key) => (
            <Link
              key={key}
              to={`${AppRoutes.documentsRepository}?export=${key}`}
              className="stage"
              aria-label={`${EXPORT_STATUS_PRESENTATION[key].label}: ${exportSummary[key]} documents`}
            >
              <b>{exportSummary[key]}</b>
              <span>{EXPORT_STATUS_PRESENTATION[key].label}</span>
            </Link>
          ))}
        </div>
      </div>
      */}

      <div className="grid c2">
        <div className="card">
          <h2>Needs your attention</h2>
          <div className="list">
            {documents.map((document) => {
              const confidence = confidenceText(document);
              return (
              <div key={document.documentId} className="li">
                <div className="t">
                  <b>{document.displayFileName ?? document.fileName}</b>
                  <small>{statusLabel(document.documentStatus ?? document.status)} · {confidence}</small>
                </div>
                <span className="pill p-warn">{confidence}</span>
                <Link to={AppRoutes.reviewsQueue} className="btn sm pri">Review</Link>
              </div>
              );
            })}
          </div>
        </div>
        <div className="card">
          <h2>Documents per day</h2>
          {hasDailyActivity ? (
            <LineChart values={dailyCounts.map((day) => day.count)} labels={dailyCounts.map((day) => day.label)} />
          ) : (
            <p className="muted" role="status">No documents received in the last 7 days.</p>
          )}
        </div>
      </div>
    </>
  );
}
