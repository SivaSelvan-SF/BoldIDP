import { useEffect, useMemo, useState } from 'react';
import { UploaderComponent, type SelectedEventArgs } from '@syncfusion/ej2-react-inputs';
import { ProgressBarComponent } from '@syncfusion/ej2-react-progressbar';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { MessageComponent } from '@syncfusion/ej2-react-notifications';
import { useNavigate } from 'react-router-dom';

import { AppRoutes } from '@/app/routing/RouteConstants';
import { refreshRepositoryAfterUpload, uploadDocument, validateUploadFile, type UploadProgressSnapshot } from '@/services/upload.service';
import { toLifecycleState } from '@/models/LifecycleState';
import { UploadSuccessCard } from '@/shared/components/lifecycle';
import { buildDocumentWorkspaceRoute } from '@/modules/document-repository/routes';
import { consumeQueuedUploadFile, queueRepositoryFocusDocumentId } from '@/services/uploadIntent.service';

export enum UploadState {
  Ready = 'Ready',
  Uploading = 'Uploading',
  Success = 'Success',
  Failed = 'Failed',
}

const emptyProgress: UploadProgressSnapshot = {
  uploadId: '',
  progressPercent: 0,
  bytesSent: 0,
  totalBytes: 0,
  currentPhase: 'validating',
  statusLabel: 'Validating',
  retryable: false,
};

export function UploadPage() {
  const navigate = useNavigate();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [notes, setNotes] = useState('');
  const [documentTypeHint, setDocumentTypeHint] = useState('');
  const [status, setStatus] = useState<UploadState>(UploadState.Ready);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [uploadSummary, setUploadSummary] = useState<{ documentId: string; name: string; status: string; stage?: string; progress?: number; submittedAt: string } | null>(null);
  const [progress, setProgress] = useState<UploadProgressSnapshot>(emptyProgress);

  useEffect(() => {
    const queuedFile = consumeQueuedUploadFile();
    if (queuedFile) {
      setSelectedFile(queuedFile);
      resetUploadState();
    }
  }, []);

  const validationMessage = useMemo(() => (selectedFile ? validateUploadFile(selectedFile) : null), [selectedFile]);

  const resetUploadState = () => {
    setStatus(UploadState.Ready);
    setErrorMessage(null);
    setSuccessMessage(null);
    setUploadSummary(null);
    setProgress(emptyProgress);
  };

  const handleFile = (file?: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    resetUploadState();
  };

  const uploadAnother = () => {
    setSelectedFile(null);
    setNotes('');
    setDocumentTypeHint('');
    resetUploadState();
  };

  const handleSubmit = async () => {
    if (status === UploadState.Uploading) return;
    if (!selectedFile) {
      setErrorMessage('Choose a file before uploading.');
      setStatus(UploadState.Failed);
      return;
    }

    const validationError = validateUploadFile(selectedFile);
    if (validationError) {
      setErrorMessage(validationError);
      setStatus(UploadState.Failed);
      return;
    }

    setStatus(UploadState.Uploading);
    setErrorMessage(null);
    setSuccessMessage(null);
    setProgress({
      ...emptyProgress,
      statusLabel: 'Validating',
    });

    let animation: number | undefined;

    try {
      setProgress({
        uploadId: `upl_${Date.now()}`,
        progressPercent: 10,
        bytesSent: Math.round(selectedFile.size * 0.1),
        totalBytes: selectedFile.size,
        currentPhase: 'validating',
        statusLabel: 'Validating',
        retryable: false,
      });

      await new Promise((resolve) => window.setTimeout(resolve, 250));
      setProgress((current) => ({ ...current, progressPercent: 35, currentPhase: 'uploading', statusLabel: 'Uploading' }));

      const uploadPromise = uploadDocument({
        file: selectedFile,
        notes,
        documentTypeHint: documentTypeHint.trim() || undefined,
        sourceChannel: 'web',
      });

      animation = window.setInterval(() => {
        setProgress((current) => {
          if (current.progressPercent >= 88) {
            return current;
          }

          const nextPercent = Math.min(88, current.progressPercent + 9);
          return {
            ...current,
            progressPercent: nextPercent,
            bytesSent: Math.round((selectedFile.size * nextPercent) / 100),
            currentPhase: 'uploading',
            statusLabel: 'Uploading',
          };
        });
      }, 220);

      const result = await uploadPromise;
      window.clearInterval(animation);

      setProgress({
        uploadId: result.uploadId,
        progressPercent: 100,
        bytesSent: selectedFile.size,
        totalBytes: selectedFile.size,
        currentPhase: result.status === 'processing' ? 'processing' : 'completed',
        statusLabel: result.status === 'processing' ? 'Processing' : 'Completed',
        retryable: false,
      });

      await refreshRepositoryAfterUpload();
      setStatus(UploadState.Success);
      setSuccessMessage('Document uploaded successfully. Processing started in the background.');
      setUploadSummary({
        documentId: result.document.documentId,
        name: result.document.displayFileName ?? result.document.fileName ?? '',
        status: result.document.documentStatus ?? result.document.status,
        stage: result.currentStage ?? result.document.currentStage,
        progress: result.progress ?? result.document.progress,
        submittedAt: new Date().toISOString(),
      });
      queueRepositoryFocusDocumentId(result.document.documentId);
    } catch (error) {
      setStatus(UploadState.Failed);
      setProgress((current) => ({ ...current, currentPhase: 'failed', statusLabel: 'Failed', retryable: true }));
      setErrorMessage(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      if (animation) {
        window.clearInterval(animation);
      }
    }
  };

  const fileLabel = selectedFile?.name ?? 'document';
  const busy = status === UploadState.Uploading;

  return (
    <div className="upload-page">
      {status === UploadState.Success && uploadSummary ? (
        <UploadSuccessCard
          documentId={uploadSummary.documentId}
          name={uploadSummary.name}
          state={toLifecycleState(uploadSummary.status, uploadSummary.stage)}
          submittedAt={uploadSummary.submittedAt}
          onViewDocument={() => navigate(buildDocumentWorkspaceRoute(uploadSummary.documentId))}
          onGoToRepository={() => navigate(`${AppRoutes.documentsRepository}?highlight=${encodeURIComponent(uploadSummary.documentId)}`)}
          onUploadAnother={uploadAnother}
        />
      ) : status === UploadState.Uploading ? (
        <section className="e-card upload-card upload-card--fade" role="status" aria-live="polite" aria-label="Uploading document">
          <div className="e-card-content">
            <h2>Uploading Document</h2>
            <p className="upload-filename">{fileLabel}</p>
            <ProgressBarComponent
              type="Linear"
              height="20"
              value={Math.round(progress.progressPercent)}
              trackThickness={12}
              progressThickness={12}
              animation={{ enable: true, duration: 300 }}
              aria-label="Upload progress"
            />
            <p className="muted">{progress.statusLabel} · {Math.round(progress.progressPercent)}% — please wait...</p>
          </div>
        </section>
      ) : status === UploadState.Failed ? (
        <section className="e-card upload-card upload-card--fade upload-failed-card" role="alert" aria-label="Upload failed">
          <div className="e-card-content">
            <h2>⚠ Upload Failed</h2>
            <dl className="upload-success__facts">
              <div><dt>File</dt><dd>{fileLabel}</dd></div>
              <div><dt>Reason</dt><dd>{errorMessage ?? 'Unable to upload document.'}</dd></div>
            </dl>
            <footer className="upload-footer">
              <ButtonComponent cssClass="e-primary" disabled={!selectedFile || Boolean(validationMessage)} onClick={handleSubmit}>Try Again</ButtonComponent>
              <ButtonComponent cssClass="e-outline" onClick={() => setStatus(UploadState.Ready)}>Choose Another File</ButtonComponent>
            </footer>
          </div>
        </section>
      ) : (
        <section className="e-card upload-card upload-card--fade" aria-label="Upload documents">
          <header className="upload-header">
            <h1>Upload Documents</h1>
            <p>Submit files for extraction, classification, validation and review.</p>
            <dl className="upload-header__meta">
              <div><dt>Supported Formats</dt><dd>PDF · JPG · PNG</dd></div>
              <div><dt>Maximum File Size</dt><dd>50 MB</dd></div>
            </dl>
          </header>
          <MessageComponent severity="Info" variant="Outlined" cssClass="upload-banner" showCloseIcon={false}>
            Documents uploaded here enter the processing pipeline automatically and may appear in Review Queue if manual verification is required.
          </MessageComponent>
          <div className={`upload-dropzone${isDragging ? ' is-dragging' : ''}`}
            onDragEnter={() => setIsDragging(true)}
            onDragLeave={() => setIsDragging(false)}
            onDrop={() => setIsDragging(false)}>
            <span className="upload-dropzone__icon" aria-hidden="true">📄</span>
            <strong>Drag &amp; Drop Files</strong>
            <span className="muted">PDF, JPG, PNG</span>
            <span className="upload-dropzone__or">OR</span>
            <UploaderComponent
              id="upload-page-uploader"
              multiple={false}
              autoUpload={false}
              showFileList={false}
              dropArea=".upload-dropzone"
              buttons={{ browse: 'Browse Files' }}
              allowedExtensions=".pdf,.jpg,.jpeg,.png"
              selected={(args: SelectedEventArgs) => handleFile(args.filesData?.[0]?.rawFile as File | undefined)}
            />
            <div className="upload-selected" aria-live="polite">
              {selectedFile ? <>Selected file: <b>{selectedFile.name}</b></> : 'No file selected'}
              {validationMessage ? <span className="upload-validation" role="alert"> {validationMessage}</span> : null}
            </div>
          </div>
          <section className="upload-info" aria-label="Document information">
            <h2>Document Information</h2>
            <div className="upload-fields">
              <label>Document Type
                <input type="text" value={documentTypeHint} placeholder="e.g. Invoice" disabled={busy} onChange={(e) => setDocumentTypeHint(e.target.value)} />
              </label>
              <label>Notes
                <input type="text" value={notes} placeholder="Optional notes" disabled={busy} onChange={(e) => setNotes(e.target.value)} />
              </label>
            </div>
          </section>
          <footer className="upload-footer">
            <ButtonComponent cssClass="e-primary e-large" disabled={!selectedFile || Boolean(validationMessage)} onClick={handleSubmit}>Upload Document</ButtonComponent>
          </footer>
        </section>
      )}
    </div>
  );
}
