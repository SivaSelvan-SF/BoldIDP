import { useEffect, useState } from 'react';
import { getOcrResult } from '@/services/document.service';
import { mockOcrResult } from '@/services/mockData';
import { ErrorState, LoadingState } from '@/shared/components/StateViews';
import { DocumentPipelineRail } from '@/shared/components/DocumentPipelineRail';

export function OcrViewerPage() {
  const [ocr, setOcr] = useState<typeof mockOcrResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getOcrResult()
      .then((result) => { if (active) setOcr(result); })
      .catch((failure: unknown) => {
        console.error('[Bold IDP] OCR data could not be loaded', failure);
        if (active) setError(failure instanceof Error ? failure.message : 'Unable to load the OCR result.');
      });
    return () => { active = false; };
  }, []);

  if (error && !ocr) {
    return <ErrorState title="OCR Data Unavailable" description={error} />;
  }

  if (!ocr) {
    return <LoadingState title="Loading OCR Data" description="Fetching OCR output." />;
  }

  return (
    <div>
      <DocumentPipelineRail currentStage="OCR" />
      <div className="workbench-split">
      <div className="panel card processing-card">
        <div className="badge">OCR Results</div>
        <h1>OCR Viewer</h1>
        <p>Confidence: {ocr.confidence}%</p>
        <pre className="ocr-text">{ocr.rawText}</pre>
      </div>
      <div className="panel card processing-card">
        <h2>Document Preview</h2>
        <div className="document-preview">
          EJ2 PDF Viewer placeholder
        </div>
      </div>
      </div>
    </div>
  );
}
