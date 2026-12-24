import { TextAreaComponent } from '@syncfusion/ej2-react-inputs';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { buildDocumentExtractionRoute, buildDocumentViewerRoute } from '@/modules/document-repository/routes';
import { useDocumentExtractionQuery } from '@/modules/extraction/extraction.queries';
import { useDocumentWorkspaceQuery } from '@/modules/document-repository/documentWorkspace.queries';
import { DocumentPipelineRail } from '@/shared/components/DocumentPipelineRail';
import { humanizeStatus } from '@/modules/processing-status/humanize';
import { Badge, DialogComponent, GridComponent, TextBoxComponent } from '@/shared/components/SyncfusionWrappers';
import { AppPage } from '@/shared/components/Shell';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { createReviewAuditEntry, buildReviewDraft, summarizeReviewFields, validateReviewField, validateReviewFields } from '../review.validation';

function formatDate(value?: string) {
  if (!value) {
    return 'Unavailable';
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString();
}

function reviewTone(status: 'Valid' | 'Warning' | 'Error') {
  if (status === 'Valid') {
    return 'success';
  }

  if (status === 'Warning') {
    return 'warning';
  }

  return 'danger';
}

export function ReviewWorkbenchPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const workspaceQuery = useDocumentWorkspaceQuery(documentId);
  const extractionQuery = useDocumentExtractionQuery(documentId);
  const [draft, setDraft] = useState<ReturnType<typeof buildReviewDraft> | null>(null);
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const rejectButtonWrapRef = useRef<HTMLDivElement | null>(null);
  const wasRejectOpenRef = useRef(false);

  useEffect(() => {
    if (isRejectDialogOpen) {
      wasRejectOpenRef.current = true;
      document.querySelector<HTMLTextAreaElement>('.review-workbench__dialog textarea')?.focus();
      const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setIsRejectDialogOpen(false); };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }
    if (wasRejectOpenRef.current) {
      wasRejectOpenRef.current = false;
      Array.from(rejectButtonWrapRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []).find((button) => button.textContent?.trim() === 'Reject')?.focus();
    }
    return undefined;
  }, [isRejectDialogOpen]);

  const initialSnapshotRef = useRef('');

  const seededReview = useMemo(() => {
    if (!workspaceQuery.data) {
      return null;
    }

    const review = buildReviewDraft(workspaceQuery.data, extractionQuery.data);
    return {
      ...review,
      fields: validateReviewFields(review.fields).fields,
    };
  }, [workspaceQuery.data, extractionQuery.data]);

  useEffect(() => {
    if (!seededReview) {
      return;
    }

    if (draft?.documentId === seededReview.documentId) {
      return;
    }

    setDraft(seededReview);
    setReviewerNotes(seededReview.reviewerNotes ?? '');
    setRejectReason(seededReview.rejectionReason ?? '');
    setRejectError('');
    setStatusMessage('');
    initialSnapshotRef.current = JSON.stringify({
      documentId: seededReview.documentId,
      reviewerNotes: seededReview.reviewerNotes ?? '',
      rejectionReason: seededReview.rejectionReason ?? '',
      fields: seededReview.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
      reviewStatus: seededReview.reviewStatus,
    });
  }, [draft?.documentId, seededReview]);

  useEffect(() => {
    if (!draft) {
      return undefined;
    }

    const beforeUnload = (event: BeforeUnloadEvent) => {
      const signature = JSON.stringify({
        documentId: draft.documentId,
        reviewerNotes,
        rejectionReason: rejectReason,
        fields: draft.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
        reviewStatus: draft.reviewStatus,
      });

      if (signature !== initialSnapshotRef.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [draft, rejectReason, reviewerNotes]);

  const validationSummary = useMemo(() => (draft ? summarizeReviewFields(draft.fields) : null), [draft]);
  const isDirty = useMemo(() => {
    if (!draft) {
      return false;
    }

    const signature = JSON.stringify({
      documentId: draft.documentId,
      reviewerNotes,
      rejectionReason: rejectReason,
      fields: draft.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
      reviewStatus: draft.reviewStatus,
    });

    return signature !== initialSnapshotRef.current;
  }, [draft, rejectReason, reviewerNotes]);

  if (!documentId) {
    return <ErrorState title="Review Workspace Unavailable" description="A document identifier is required to open the review workspace." />;
  }

  if (workspaceQuery.isError) {
    const message = workspaceQuery.error instanceof Error ? workspaceQuery.error.message : 'Unable to load the review workspace.';
    return <ErrorState title="Review Workspace Unavailable" description={message} />;
  }

  if (workspaceQuery.isPending || !seededReview) {
    return <LoadingState title="Loading Review Workspace" description="Fetching document context and review data." />;
  }

  const activeReview = draft ?? seededReview;
  const summary = validationSummary ?? summarizeReviewFields(activeReview.fields);
  const isFinalized = activeReview.reviewStatus === 'Approved' || activeReview.reviewStatus === 'Rejected';
  const canApprove = !summary.hasBlockingIssues && !isFinalized;
  const overallTone = summary.overallStatus === 'Missing' ? 'danger' : reviewTone(summary.overallStatus);
  const extractionUnavailable = extractionQuery.isError && !extractionQuery.data;

  function updateField(fieldName: string, value: string) {
    setDraft((current) => {
      if (!current || isFinalized) {
        return current;
      }

      const nextFields = current.fields.map((field) => (
        field.fieldName === fieldName
          ? validateReviewField({ ...field, fieldValue: value })
          : field
      ));

      return {
        ...current,
        fields: validateReviewFields(nextFields).fields,
      };
    });
  }

  function saveDraft() {
    if (!draft) {
      return;
    }

    const savedDraft = {
      ...draft,
      reviewStatus: 'Draft saved',
      lastReviewedAt: new Date().toISOString(),
      lastReviewedBy: 'Current reviewer',
      reviewerNotes,
      auditTrail: [
        createReviewAuditEntry('Draft saved', 'Current reviewer', 'Draft', 'Draft review values were saved.'),
        ...draft.auditTrail,
      ],
    };

    setDraft(savedDraft);
    setStatusMessage('Draft saved successfully.');
    initialSnapshotRef.current = JSON.stringify({
      documentId: savedDraft.documentId,
      reviewerNotes,
      rejectionReason: rejectReason,
      fields: savedDraft.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
      reviewStatus: savedDraft.reviewStatus,
    });
  }

  function approveDocument() {
    if (!draft || !canApprove) {
      return;
    }

    const approvedDraft = {
      ...draft,
      documentStatus: 'Completed',
      currentStage: 'Workflow / Approval',
      reviewStatus: 'Approved',
      lastReviewedAt: new Date().toISOString(),
      lastReviewedBy: 'Current reviewer',
      reviewerNotes,
      auditTrail: [
        createReviewAuditEntry('Document approved', 'Current reviewer', 'Approved', 'The review was approved.'),
        ...draft.auditTrail,
      ],
    };

    setDraft(approvedDraft);
    setStatusMessage('Document approved.');
    initialSnapshotRef.current = JSON.stringify({
      documentId: approvedDraft.documentId,
      reviewerNotes,
      rejectionReason: rejectReason,
      fields: approvedDraft.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
      reviewStatus: approvedDraft.reviewStatus,
    });
  }

  function openRejectDialog() {
    setRejectError('');
    setIsRejectDialogOpen(true);
  }

  function confirmReject() {
    if (!draft) {
      return;
    }

    if (!rejectReason.trim()) {
      setRejectError('A rejection reason is required.');
      return;
    }

    const rejectedDraft = {
      ...draft,
      documentStatus: 'Review Required',
      currentStage: 'Review Workbench',
      reviewStatus: 'Rejected',
      lastReviewedAt: new Date().toISOString(),
      lastReviewedBy: 'Current reviewer',
      reviewerNotes,
      rejectionReason: rejectReason.trim(),
      auditTrail: [
        createReviewAuditEntry('Document rejected', 'Current reviewer', 'Rejected', rejectReason.trim()),
        ...draft.auditTrail,
      ],
    };

    setDraft(rejectedDraft);
    setStatusMessage('Document rejected.');
    setIsRejectDialogOpen(false);
    initialSnapshotRef.current = JSON.stringify({
      documentId: rejectedDraft.documentId,
      reviewerNotes,
      rejectionReason: rejectedDraft.rejectionReason ?? '',
      fields: rejectedDraft.fields.map((field) => ({ fieldName: field.fieldName, fieldValue: field.fieldValue })),
      reviewStatus: rejectedDraft.reviewStatus,
    });
  }

  return (
    <AppPage>
      <div>
        <DocumentPipelineRail currentStage={activeReview.currentStage} />

        <div className="document-viewer review-workspace">
          <div className="document-viewer__header review-workspace__header">
            <div>
              <p className="eyebrow">Review and Validation</p>
              <h1>{activeReview.documentName}</h1>
              <p className="muted">
                Document {activeReview.documentId} · {activeReview.documentType} · {humanizeStatus(activeReview.documentStatus)}
              </p>
            </div>
            <div className="document-viewer__header-actions">
              <Badge tone={overallTone}>{summary.overallStatus}</Badge>
              <Badge tone={summary.hasBlockingIssues ? 'danger' : 'warning'}>
                {summary.errorCount + summary.missingCount} blocking
              </Badge>
              <Badge tone="neutral">{summary.warningCount} warnings</Badge>
              <Link className="button secondary" to={buildDocumentViewerRoute(activeReview.documentId)}>Open Viewer</Link>
              <Link className="button secondary" to={buildDocumentExtractionRoute(activeReview.documentId)}>Back to Extraction</Link>
            </div>
          </div>

          {extractionUnavailable ? (
            <div className="panel card review-workbench__notice">
              <EmptyState title="Extraction Data Unavailable" description="The review workspace loaded using document context while extraction data was unavailable." />
            </div>
          ) : null}

          {statusMessage ? (
            <div className="panel card review-workbench__notice">
              <strong>{statusMessage}</strong>
            </div>
          ) : null}

          <div className="review-workbench review-workspace__layout">
            <section className="pane card review-workspace__pane">
              <h3>Document Context</h3>
              <div className="field-grid review-workbench__summary">
                <div className="field-row">
                  <strong>Stage</strong>
                  <span>{humanizeStatus(activeReview.currentStage)}</span>
                </div>
                <div className="field-row">
                  <strong>Progress</strong>
                  <span>{activeReview.progress}%</span>
                </div>
                <div className="field-row">
                  <strong>Confidence</strong>
                  <span>{activeReview.overallConfidence}%</span>
                </div>
                <div className="field-row">
                  <strong>Last Reviewed</strong>
                  <span>{formatDate(activeReview.lastReviewedAt)}</span>
                </div>
                <div className="field-row">
                  <strong>Reviewer</strong>
                  <span>{activeReview.lastReviewedBy ?? 'Unassigned'}</span>
                </div>
                <div className="field-row">
                  <strong>Notes</strong>
                  <span>{activeReview.reviewerNotes ?? 'No reviewer notes yet.'}</span>
                </div>
              </div>

              <h3>Audit Trail</h3>
              <div className="queue-list">
                {activeReview.auditTrail.map((entry) => (
                  <div className="queue-item" key={`${entry.action}-${entry.at}`}>
                    <strong>{entry.action}</strong>
                    <div className="muted">{entry.actor} · {formatDate(entry.at)}</div>
                    {entry.note ? <div>{entry.note}</div> : null}
                  </div>
                ))}
              </div>
            </section>

            <section className="pane card review-workspace__pane review-workspace__pane--fields">
              <h3>Field Review</h3>
              <GridComponent>
                <div className="field-grid">
                  {activeReview.fields.map((field) => (
                    <div className="field-row review-field-row" key={field.fieldName}>
                      <div className="review-field-row__meta">
                        <strong>{field.fieldName}</strong>
                        <span className="muted">Original: {field.originalValue || '—'}</span>
                        <span className="muted">Page {field.pageNumber ?? 1}{field.boundingBoxReference ? ` · ${field.boundingBoxReference}` : ''}</span>
                        <Badge tone={reviewTone(field.validationStatus === 'Missing' || field.validationStatus === 'Error' ? 'Error' : field.validationStatus === 'Warning' ? 'Warning' : 'Valid')}>
                          {field.validationStatus}
                        </Badge>
                      </div>

                      <div className="review-field-row__edit">
                        <label>
                          <span className="muted">Edited Value</span>
                          <TextBoxComponent
                            value={field.fieldValue}
                            onChange={(event) => updateField(field.fieldName, event.currentTarget.value)}
                            disabled={isFinalized || field.editable === false}
                            aria-label={field.fieldName}
                          />
                        </label>
                        <div className="muted">Confidence: {field.confidence}%</div>
                        {field.validationMessage ? <div className={field.validationStatus === 'Error' || field.validationStatus === 'Missing' ? 'error-text' : 'muted'}>{field.validationMessage}</div> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </GridComponent>
            </section>

            <section className="pane card review-workspace__pane">
              <h3>Workflow Actions</h3>
              <div className="field-grid review-workbench__summary">
                <div className="field-row">
                  <strong>Draft State</strong>
                  <span>{activeReview.reviewStatus}</span>
                </div>
                <div className="field-row">
                  <strong>Dirty</strong>
                  <span>{isDirty ? 'Unsaved changes' : 'Saved'}</span>
                </div>
                <div className="field-row">
                  <strong>Blocking Issues</strong>
                  <span>{summary.errorCount + summary.missingCount}</span>
                </div>
              </div>

              <label className="review-workbench__label">
                <span className="muted">Reviewer Notes</span>
                <TextAreaComponent
                  value={reviewerNotes}
                  enabled={!isFinalized}
                  placeholder="Capture any reviewer notes before saving or approving"
                  htmlAttributes={{ rows: '5', 'aria-label': 'Reviewer notes' }}
                  input={(args: { value?: string }) => setReviewerNotes(args.value ?? '')}
                  change={(args: { value?: string }) => setReviewerNotes(args.value ?? '')}
                />
              </label>

              <div className="review-actions review-workbench__actions" ref={rejectButtonWrapRef}>
                <ButtonComponent type="button" cssClass="button secondary" onClick={saveDraft} disabled={isFinalized}>
                  Save Draft
                </ButtonComponent>
                <ButtonComponent type="button" cssClass="button primary" onClick={approveDocument} disabled={!canApprove}>
                  Approve
                </ButtonComponent>
                <ButtonComponent type="button" cssClass="button secondary" onClick={openRejectDialog} disabled={isFinalized}>
                  Reject
                </ButtonComponent>
              </div>

              <div className="panel card review-workbench__validation">
                <div className="muted">Validation Summary</div>
                <div className="queue-list">
                  <div className="queue-item">
                    <strong>{summary.validCount} valid</strong>
                  </div>
                  <div className="queue-item">
                    <strong>{summary.warningCount} warnings</strong>
                  </div>
                  <div className="queue-item">
                    <strong>{summary.errorCount} errors</strong>
                  </div>
                  <div className="queue-item">
                    <strong>{summary.missingCount} missing</strong>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        {isRejectDialogOpen ? (
          <div className="review-workbench__overlay">
            <DialogComponent label="Reject Document">
              <div className="review-workbench__dialog">
                <h3>Reject Document</h3>
                <p className="muted">Provide a rejection reason to document why the review cannot proceed.</p>
                <TextAreaComponent
                  value={rejectReason}
                  placeholder="Enter the rejection reason"
                  htmlAttributes={{ rows: '4', 'aria-label': 'Rejection reason' }}
                  input={(args: { value?: string }) => { setRejectReason(args.value ?? ''); setRejectError(''); }}
                  change={(args: { value?: string }) => { setRejectReason(args.value ?? ''); setRejectError(''); }}
                />
                {rejectError ? <div className="error-text" role="alert">{rejectError}</div> : null}
                <div className="review-actions review-workbench__dialog-actions">
                  <ButtonComponent type="button" cssClass="button primary" onClick={confirmReject}>
                    Confirm Reject
                  </ButtonComponent>
                  <ButtonComponent type="button" cssClass="button secondary" onClick={() => setIsRejectDialogOpen(false)}>
                    Cancel
                  </ButtonComponent>
                </div>
              </div>
            </DialogComponent>
          </div>
        ) : null}
      </div>
    </AppPage>
  );
}
