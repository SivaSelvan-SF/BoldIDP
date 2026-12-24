import { useEffect, useState } from 'react';
import { getWorkflowApprovalState } from '@/services/document.service';
import { mockWorkflowApproval } from '@/services/mockData';
import { isServerApiConfigured } from '@/services/apiClient';
import { UnderDevelopment } from '@/shared/components/UnderDevelopment';
import { ErrorState, LoadingState } from '@/shared/components/StateViews';
import { DocumentPipelineRail } from '@/shared/components/DocumentPipelineRail';

export function WorkflowApprovalPage() {
  const [data, setData] = useState<typeof mockWorkflowApproval | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (isServerApiConfigured()) return undefined;
    let active = true;
    getWorkflowApprovalState()
      .then((result) => { if (active) setData(result); })
      .catch((error: unknown) => {
        console.error('[Bold IDP] Page data could not be loaded', error);
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, []);

  if (failed && !data) {
    return <ErrorState title="Approval Data Unavailable" description="The workflow approval details could not be loaded." />;
  }
  
  // The server has no endpoint for this page; only the offline demo has data for it.
  if (isServerApiConfigured()) {
    return <UnderDevelopment title="Approval" subtitle="This page has no live data yet." feature="Workflow approvals are" upcoming="Approvals outside the Review module" />;
  }

  if (!data) {
    return <LoadingState title="Loading Approval Data" description="Fetching workflow approval details." />;
  }

  return (
    <div>
      <DocumentPipelineRail currentStage="Workflow / Approval" />
      <div className="panel card approval-page">
        <div className="badge">Workflow Approval</div>
        <h1>Approval</h1>
        <p>Status: <strong>{data.status}</strong></p>
        <p>Next Action: {data.nextAction}</p>
        <p>Approver: {data.approver}</p>
        <div className="review-actions">
          <button type="button" className="secondary-button">Reject</button>
          <button type="button" className="primary-button">Approve and Complete</button>
        </div>
      </div>
    </div>
  );
}
