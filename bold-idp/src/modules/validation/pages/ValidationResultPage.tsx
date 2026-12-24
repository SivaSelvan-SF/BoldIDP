import { useEffect, useState } from 'react';
import { getValidationResult } from '@/services/document.service';
import { mockValidationResult } from '@/services/mockData';
import { isServerApiConfigured } from '@/services/apiClient';
import { UnderDevelopment } from '@/shared/components/UnderDevelopment';
import { ErrorState, LoadingState } from '@/shared/components/StateViews';
import { DocumentPipelineRail } from '@/shared/components/DocumentPipelineRail';
import { humanizeStatus } from '@/modules/processing-status/humanize';

export function ValidationResultPage() {
  const [data, setData] = useState<typeof mockValidationResult | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (isServerApiConfigured()) return undefined;
    let active = true;
    getValidationResult()
      .then((result) => { if (active) setData(result); })
      .catch((error: unknown) => {
        console.error('[Bold IDP] Page data could not be loaded', error);
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, []);

  // The server has no endpoint for this page; only the offline demo has data for it.
  if (isServerApiConfigured()) {
    return <UnderDevelopment title="Validation result" subtitle="This page has no live data yet." feature="Standalone validation results are" upcoming="Validation results outside a review" />;
  }

  if (failed && !data) {
    return <ErrorState title="Validation Data Unavailable" description="The validation results could not be loaded." />;
  }

  if (!data) {
    return <LoadingState title="Loading Validation Data" description="Fetching validation results." />;
  }

  return (
    <div>
      <DocumentPipelineRail currentStage="Validation Result" />
      <div className="workbench-split">
        <div className="panel card processing-card">
          <div className="badge">Validation Results</div>
          <h1>Validation Result</h1>
          <p>Status: <strong>{humanizeStatus(data.status)}</strong></p>
          <p>Confidence: {data.confidence}%</p>
          <table className="table">
            <tbody>
              {data.checks.map((check) => (
                <tr key={check.name}>
                  <th>{check.name}</th>
                  <td>{check.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel card processing-card">
          <h2>Next Action</h2>
          <p>{data.status === 'Passed' ? 'Validated content can proceed to review workbench.' : 'Validation requires correction before review.'}</p>
          <div className="review-actions">
            <button type="button" className="secondary-button">Request Correction</button>
            <button type="button" className="primary-button">Send to Review</button>
          </div>
        </div>
      </div>
    </div>
  );
}
