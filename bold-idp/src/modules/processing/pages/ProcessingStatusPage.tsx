import { useEffect, useState } from 'react';
import { getDashboardDocuments, getProcessingStages, subscribeToDocumentRepositoryChanges } from '@/services/document.service';
import type { MockDocument } from '@/services/mockData';
import { subscribeToLiveDocumentRefresh } from '@/services/liveDocumentActivity';
import { EmptyState, LoadingState } from '@/shared/components/StateViews';
import { humanizeStatus } from '@/modules/processing-status/humanize';

export function ProcessingStatusPage() {
  const [stages, setStages] = useState<string[] | null>(null);
  const [documents, setDocuments] = useState<MockDocument[] | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadData = () => {
      Promise.all([getProcessingStages(), getDashboardDocuments()]).then(([stageResult, documentResult]) => {
        if (isActive) {
          setStages(stageResult);
          setDocuments(documentResult);
        }
      }).catch((error: unknown) => {
        // A failed refresh keeps what is on screen; a failed first load shows an empty page instead of loading forever.
        console.error('[Bold IDP] Processing status could not be loaded', error);
        if (isActive) {
          setStages((current) => current ?? []);
          setDocuments((current) => current ?? []);
        }
      });
    };

    loadData();
    const unsubscribe = subscribeToDocumentRepositoryChanges(loadData);
    const unsubscribeLive = subscribeToLiveDocumentRefresh(loadData);

    return () => {
      isActive = false;
      unsubscribe();
      unsubscribeLive();
    };
  }, []);

  if (!stages || !documents) {
    return <LoadingState title="Loading Processing Status" description="Fetching mock lifecycle data." />;
  }

  // The server list can arrive as `{ items: [...] }` and with `documentStatus` / `extractionConfidence`; read both shapes so the page never crashes or shows empty values.
  const stageNames: string[] = Array.isArray(stages) ? stages : ((stages as unknown as { items?: string[] }).items ?? []);
  const statusOf = (document: MockDocument) => document.status ?? document.documentStatus ?? 'Queued';
  const confidenceOf = (document: MockDocument) => {
    const value = document.confidence ?? (document as unknown as { extractionConfidence?: number }).extractionConfidence;
    return typeof value === 'number' ? `${value}%` : '—';
  };
  const queuedCount = documents.filter((document) => statusOf(document) === 'Queued').length;
  const processingCount = documents.filter((document) => statusOf(document) === 'Processing').length;
  const completedCount = documents.filter((document) => statusOf(document) === 'Completed').length;
  const reviewCount = documents.filter((document) => statusOf(document) !== 'Completed').length;

  return (
    <div className="panel card">
      <div className="badge">Processing Lifecycle</div>
      <h1>Review Queue</h1>
      <p className="muted">Live health of every document stage in the prototype reference.</p>
      {documents.length === 0 ? <EmptyState title="No Documents" description="There are no documents in the queue yet." /> : null}
      <div className="queue-monitor">
        {documents.map((document) => (
          <div key={document.documentId} className="queue-monitor__row">
            <strong>{document.fileName}</strong>
            <span>{humanizeStatus(statusOf(document))}</span>
            <span>{confidenceOf(document)}</span>
          </div>
        ))}
      </div>
      <div className="grid k4 processing-kpis">
        <div className="card kpi"><div className="l">Queued</div><div className="v">{queuedCount}</div></div>
        <div className="card kpi"><div className="l">Processing</div><div className="v">{processingCount}</div></div>
        <div className="card kpi"><div className="l">Completed</div><div className="v">{completedCount}</div></div>
        <div className="card kpi"><div className="l">Review Pending</div><div className="v">{reviewCount}</div></div>
      </div>
      <div className="stage-list">
        {stageNames.map((stage, index) => (
          <div key={stage} className={`stage-item ${index === stageNames.length - 1 ? 'active' : ''}`}>
            {stage}
          </div>
        ))}
      </div>
    </div>
  );
}
