import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { TextAreaComponent, TextBoxComponent } from '@syncfusion/ej2-react-inputs';
// S-004R action dialogs: Approve / Reject / Assign, built on Syncfusion DialogComponent.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ModalShell } from '@/features/schema-management/catalog/components/ModalShell';

const MAX_COMMENTS = 1000;
/** Spec 15.1: reason 1-100 characters, notes 1-2000 characters. */
const MAX_REJECT_REASON = 100;

const REJECT_REASONS = [
  'Validation Failure',
  'Incorrect Extraction',
  'Incorrect Classification',
  'Low Confidence Extraction',
  'Poor Document Quality',
  'Missing Information',
  'Duplicate Document',
  'Other',
] as const;

type ShellProps = {
  open: boolean;
  header: string;
  label: string;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
};

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// A React portal, not Syncfusion's DialogComponent: that component relocates its DOM outside React's tree, so React
// onChange / onClick handlers inside it never fire (typed comments never reached state and Reject stayed disabled).
// The portal keeps events delegated through React; this shell adds overlay, Escape, focus trap and focus restore.
function DialogShell({ open, header, label, onClose, children, footer }: ShellProps) {
  const panel = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement as HTMLElement | null;
    const node = panel.current;
    if (node) (node.querySelector<HTMLElement>('textarea, input, select, button') ?? node).focus();
    return () => { previous?.focus?.(); };
  }, [open]);

  if (!open) return null;

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') { event.stopPropagation(); closeRef.current(); return; }
    if (event.key !== 'Tab' || !panel.current) return;
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) { event.preventDefault(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  return createPortal(
    <div className="review-dialog__overlay" onKeyDown={onKeyDown}>
      <div ref={panel} className="review-dialog" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <div className="review-dialog__header">
          <h2 className="review-dialog__title">{header}</h2>
          <ButtonComponent type="button" cssClass="review-dialog__close" aria-label="Close dialog" onClick={onClose}>×</ButtonComponent>
        </div>
        <div className="review-dialog__body">{children}</div>
        <div className="review-dialog__actions">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}

/** TASK-0005: shown at 15 min of inactivity; counts down to the 20 min release. */
export function InactivityDialog({ secondsLeft, onContinue }: { secondsLeft: number | null; onContinue: () => void }) {
  const mm = secondsLeft === null ? '' : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;
  return (
    <DialogShell open={secondsLeft !== null} header="Are you still reviewing?" label="Inactivity warning" onClose={onContinue}
      footer={<ButtonComponent type="button" cssClass="primary-button review-dialog__primary" onClick={onContinue}>Continue Reviewing</ButtonComponent>}>
      <p role="alert">You have been inactive. This review will be released in <strong>{mm}</strong> so others can work on it.</p>
    </DialogShell>
  );
}

/** Offered to read-only viewers once the server confirms the previous reviewer's lock is gone. */
export function HandoffDialog({ open, onAccept, onDecline }: { open: boolean; onAccept: () => void; onDecline: () => void }) {
  return (
    <DialogShell open={open} header="Document Available for Review" label="Document available for review" onClose={onDecline}
      footer={(
        <>
          <ButtonComponent type="button" cssClass="secondary-button" onClick={onDecline}>No, Continue Viewing</ButtonComponent>
          <ButtonComponent type="button" cssClass="primary-button review-dialog__primary" onClick={onAccept}>Yes, Start Reviewing</ButtonComponent>
        </>
      )}>
      <p>The previous reviewer has left this document. Would you like to take over the review?</p>
    </DialogShell>
  );
}

/** TASK-0005: confirmation before an administrator releases another user's review lock. */
export function ReleaseLockDialog({ open, documentName, submitting, error, onConfirm, onTakeOver, onClose }: {
  open: boolean; documentName?: string; submitting: boolean; error?: string | null; onConfirm: () => void; onTakeOver?: () => void; onClose: () => void;
}) {
  return (
    <DialogShell open={open} header="Release Review Lock" label="Release review lock" onClose={onClose}
      footer={(
        <>
          <ButtonComponent type="button" cssClass="secondary-button" onClick={onClose} disabled={submitting}>Cancel</ButtonComponent>
          {onTakeOver ? (
            <ButtonComponent type="button" cssClass="primary-button review-dialog__primary" onClick={onTakeOver} disabled={submitting}>
              {submitting ? 'Releasing…' : 'Release & Take Over'}
            </ButtonComponent>
          ) : (
            // The queue has no workspace to take over in, so it keeps the plain release.
            <ButtonComponent type="button" cssClass="primary-button review-dialog__primary" onClick={onConfirm} disabled={submitting}>
              {submitting ? 'Releasing…' : 'Release Lock'}
            </ButtonComponent>
          )}
        </>
      )}>
      <p>Release the review lock{documentName ? ` on ${documentName}` : ''}? The current reviewer will lose edit access and any unsaved edits.</p>
      {error ? <p role="alert" className="review-dialog__error">{error}</p> : null}
    </DialogShell>
  );
}

/** TASK-0005: leaving the workspace with unsaved edits (in-app navigation). */
export function LeaveReviewDialog({ open, onStay, onLeave }: { open: boolean; onStay: () => void; onLeave: () => void }) {
  return (
    <DialogShell open={open} header="Leave this review?" label="Unsaved changes" onClose={onStay}
      footer={(
        <>
          <ButtonComponent type="button" cssClass="secondary-button" onClick={onStay}>Stay</ButtonComponent>
          <ButtonComponent type="button" cssClass="primary-button review-dialog__primary" onClick={onLeave}>Leave</ButtonComponent>
        </>
      )}>
      <p>You have unsaved edits. If you leave, they will be lost.</p>
    </DialogShell>
  );
}

export function ApproveReviewDialog({
  open,
  onClose,
  onSubmit,
  submitting,
  dirtyCount,
  documentName,
  reviewStatus,
  summary,
  blockingErrors = [],
  error,
  ruleIssues = [],
  canOverride = false,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (comments: string, overrideReason?: string) => void;
  submitting: boolean;
  dirtyCount: number;
  documentName: string;
  reviewStatus?: string;
  /** Rules the document fails; errors block approval, warnings are shown only. */
  ruleIssues?: Array<{ fieldName: string; ruleId: string; severity: string; message: string; evaluation?: string | null }>;
  /** Holds Review.Override: may approve despite error-severity rules, with a reason. */
  canOverride?: boolean;
  summary?: {
    totalFields: number; validatedFields: number; modifiedFields: number; lowConfidenceFields: number; validationIssues: number;
    /** Live review progress (same source as the progress bar); optional so older callers keep working. */
    autoAcceptedFields?: number; correctedFields?: number; needsReviewFields?: number; completePct?: number;
  };
  /** Required-field validation failures; any entry blocks approval. */
  blockingErrors?: string[];
  /** Why the last approve attempt failed (the server's own message); shown inside the dialog. */
  error?: string | null;
}) {
  const [comments, setComments] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  useEffect(() => { if (open) { setComments(''); setOverrideReason(''); } }, [open]);
  // === Phase 2 - Rules Approval Validation (Reserved for future release) ===
  // A rule that could not run (an input is missing) is neither a failure nor a warning, and never blocks approval.
  // const ranIssues = ruleIssues.filter((i) => i.evaluation !== 'notEvaluated');
  // const ruleErrors = ranIssues.filter((i) => i.severity.toLowerCase() === 'error');
  // const ruleWarnings = ranIssues.filter((i) => i.severity.toLowerCase() !== 'error');
  // const needsOverride = ruleErrors.length > 0;
  // const overrideMissing = needsOverride && (!canOverride || overrideReason.trim() === '');
  // === End Phase 2 - Rules Approval Validation ===
  const needsOverride = false;
  const overrideMissing = false;
  const hasIssues = Boolean(summary && summary.validationIssues > 0);
  const blocked = blockingErrors.length > 0 || hasIssues || overrideMissing;
  const tooLong = comments.length > MAX_COMMENTS;
  if (!open) return null;
  // === Phase 2 - Rules Approval Validation (Reserved for future release) ===
  // Same layout as the admin Invite user dialog: title, short note, labelled fields, grouped content, actions bottom right.
  // const issueCard = (title: string, tone: 'error' | 'warning', list: typeof ruleIssues, note: string) => (
  //   <section className={`rule-issues rule-issues--${tone}`} aria-label={title}>
  //     <h3 className="rule-issues__title">
  //       <span className="rule-issues__icon" aria-hidden="true">{tone === 'error' ? '!' : 'i'}</span>
  //       {title}
  //       <span className="rule-issues__count">{list.length}</span>
  //     </h3>
  //     <p className="note approve-dialog__card-note">{note}</p>
  //     <ul className="rule-issues__list">
  //       {list.map((i) => (
  //         <li key={`${i.ruleId}-${i.fieldName}`} className="rule-issues__item">
  //           <span className="rule-issues__message">{i.message}</span>
  //           <span className="rule-issues__field rule-issues__field--static">{i.fieldName}</span>
  //         </li>
  //       ))}
  //     </ul>
  //   </section>
  // );
  // === End Phase 2 - Rules Approval Validation ===
  return (
    <ModalShell label="Approve review" width="560px" onClose={submitting ? undefined : onClose}>
      <h2 className="approve-dialog__title">Approve Document</h2>
      <p className="note">
        <span>Are you sure you want to approve this document?</span>{' '}
        <span>This action will complete the review process.</span>
      </p>

      <div className="card approve-dialog__document">
        <div>
          <span className="approve-dialog__caption">Document</span>
          <strong className="approve-dialog__document-name">{documentName}</strong>
        </div>
        {reviewStatus && (
          <div>
            <span className="approve-dialog__caption">Review Status</span>
            <strong>{reviewStatus}</strong>
          </div>
        )}
      </div>

      {summary && (
        <section aria-label="Validation Summary" className="approve-dialog__section">
          <h3 className="approve-dialog__heading">Validation Summary</h3>
          <ul className="approve-dialog__summary">
            <li>Total Fields: {summary.totalFields}</li>
            {summary.completePct !== undefined && <li>Review Complete: {summary.completePct}%</li>}
            {summary.autoAcceptedFields !== undefined && <li>Auto Accepted Fields: {summary.autoAcceptedFields}</li>}
            <li>Validated Fields: {summary.validatedFields}</li>
            {summary.correctedFields !== undefined && <li>Corrected Fields: {summary.correctedFields}</li>}
            {summary.needsReviewFields !== undefined && <li>Needs Review Fields: {summary.needsReviewFields}</li>}
            <li>Modified Fields: {summary.modifiedFields}</li>
            <li>Low Confidence Fields: {summary.lowConfidenceFields}</li>
            <li>Validation Issues: {summary.validationIssues}</li>
          </ul>
        </section>
      )}

      {hasIssues && (
        <div role="alert" className="error-text approve-dialog__alert">
          {summary && summary.validationIssues === 1
            ? '1 field still requires review and the document cannot be approved yet.'
            : `${summary?.validationIssues ?? 0} fields still require review and the document cannot be approved yet.`}
        </div>
      )}

      {/* === Phase 2 - Rules Approval Validation (Reserved for future release) === */}
      {/* {needsOverride && (
        <div role="alert" className="approve-dialog__section">
          {issueCard('Rule Errors', 'error', ruleErrors, canOverride
            ? `${ruleErrors.length} validation rule${ruleErrors.length === 1 ? '' : 's'} failed. Give a reason to approve anyway; it is recorded in the audit trail.`
            : `${ruleErrors.length} validation rule${ruleErrors.length === 1 ? '' : 's'} failed. You need the Review.Override permission to approve anyway, or correct the values.`)}
        </div>
      )}
      {needsOverride && canOverride && (
        <label className="field approve-dialog__section">
          <span>Override Reason</span>
          <TextAreaComponent cssClass="review-dialog__textarea" value={overrideReason} htmlAttributes={{ 'aria-label': 'Override reason', rows: '2', maxlength: String(MAX_COMMENTS) }} input={(args: { value?: string }) => setOverrideReason(args.value ?? '')} change={(args: { value?: string }) => setOverrideReason(args.value ?? '')} />
          <span className="note">Required. Explain why the document is correct despite the failed rules.</span>
        </label>
      )}
      {ruleWarnings.length > 0 && (
        <div role="status" className="approve-dialog__section">
          {issueCard('Rule Warnings', 'warning', ruleWarnings, 'Warnings do not block approval.')}
        </div>
      )} */}
      {/* === End Phase 2 - Rules Approval Validation === */}

      <label className="field approve-dialog__section">
        <span>Approval Comments (Optional)</span>
        <TextAreaComponent cssClass="review-dialog__textarea" value={comments} htmlAttributes={{ 'aria-label': 'Approval comments', rows: '3', maxlength: String(MAX_COMMENTS) }} input={(args: { value?: string }) => setComments(args.value ?? '')} change={(args: { value?: string }) => setComments(args.value ?? '')} />
      </label>
      {dirtyCount > 0 && <p role="status" className="note">{dirtyCount} unsaved field change(s) will be sent with the approval.</p>}
      {blockingErrors.length > 0 && (
        <div role="alert" className="error-text approve-dialog__alert">
          <p>Resolve the following before approving:</p>
          <ul>{blockingErrors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      {error && <p role="alert" className="error-text approve-dialog__alert">{error}</p>}

      <div className="approve-dialog__actions">
        <ButtonComponent type="button" cssClass="secondary-button" onClick={onClose} disabled={submitting}>Cancel</ButtonComponent>
        <ButtonComponent type="button" cssClass="primary-button review-dialog__primary" onClick={() => onSubmit(comments.trim(), needsOverride ? overrideReason.trim() : undefined)} disabled={submitting || blocked || tooLong}>
          {submitting ? 'Completing Review...' : 'Approve'}
        </ButtonComponent>
      </div>
    </ModalShell>
  );
}

export function RejectReviewDialog({
  open,
  onClose,
  onSubmit,
  submitting,
  dirtyCount,
  documentName,
  error,
  onSaveDraft,
  savingDraft = false,
}: {
  open: boolean;
  onClose: () => void;
  documentName: string;
  onSubmit: (reason: string) => void;
  submitting: boolean;
  dirtyCount: number;
  /** Saves the reviewer's unsaved edits as a draft without leaving the dialog. Hidden when not provided. */
  onSaveDraft?: () => void;
  savingDraft?: boolean;
  /** Why the last reject attempt failed (conflict, lock lost, server error); shown inside the dialog. */
  error?: string | null;
}) {
  const [reason, setReason] = useState<string>('');
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (open) { setReason(''); setTouched(false); } }, [open]);
  const invalid = reason.trim() === '' || reason.length > MAX_REJECT_REASON;

  return (
    <DialogShell
      open={open}
      header="Reject Document"
      label="Reject review"
      onClose={onClose}
      footer={(
        <>
          <ButtonComponent type="button" cssClass="secondary-button" onClick={onClose} disabled={submitting}>Cancel</ButtonComponent>
          <ButtonComponent
            type="button"
            cssClass="primary-button review-dialog__primary"
            disabled={submitting || invalid}
            onClick={() => { setTouched(true); if (!invalid) onSubmit(reason); }}
          >
            {submitting ? 'Rejecting Document...' : 'Reject'}
          </ButtonComponent>
        </>
      )}
    >
      <label htmlFor="review-reject-reason">Reason *</label>
      <DropDownListComponent
        id="review-reject-reason"
        cssClass="review-dialog__select"
        placeholder="Select a reason"
        dataSource={[...REJECT_REASONS]}
        value={reason || undefined}
        change={(args: { value?: unknown }) => { setReason(args.value == null ? '' : String(args.value)); setTouched(true); }}
      />
      {touched && invalid && <p role="alert" className="review-dialog__error">A reason is required.</p>}
      <p className="review-dialog__label">Document</p>
      <p><strong>{documentName}</strong></p>
      {error && <p role="alert" className="review-dialog__error">{error}</p>}
      {dirtyCount > 0 && (
        <div role="alert" className="review-dialog__warning">
          <p>{dirtyCount} unsaved field change{dirtyCount === 1 ? '' : 's'} will not be sent with the rejection.</p>
          <p>Rejecting does not save your edits. Save the draft first if you want to keep them.</p>
          {onSaveDraft && (
            <ButtonComponent type="button" cssClass="secondary-button" onClick={onSaveDraft} disabled={submitting || savingDraft}>
              {savingDraft ? 'Saving…' : 'Save Draft'}
            </ButtonComponent>
          )}
        </div>
      )}
    </DialogShell>
  );
}

/** A person the review can be assigned to. Role, workload and "you" are shown when the reviewer directory provides them. */
export type ReviewerChoice = {
  id: string;
  displayName: string;
  role?: string;
  openReviews?: number;
  isSelf?: boolean;
  /** Shown instead of allowing the choice, e.g. "Current reviewer". */
  disabledReason?: string;
};

const reviewerText = (r: ReviewerChoice) => {
  const extra = [r.role, typeof r.openReviews === 'number' ? `${r.openReviews} open review${r.openReviews === 1 ? '' : 's'}` : null, r.disabledReason]
    .filter(Boolean).join(' · ');
  return `${r.displayName}${r.isSelf ? ' (you)' : ''}${extra ? ` — ${extra}` : ''}`;
};

export function AssignReviewDialog({
  open,
  onClose,
  onSubmit,
  submitting,
  reviewers,
  error,
  reassign = false,
  currentAssigneeName,
  lockedByName,
  canOverride = false,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  /** reason is passed only when reassigning. */
  onSubmit: (reviewerId: string, comments: string, reason?: string) => void;
  submitting: boolean;
  reviewers: ReviewerChoice[];
  error?: string | null;
  /** The review already has an assignee: the dialog reassigns it. */
  reassign?: boolean;
  currentAssigneeName?: string | null;
  /** Someone else has the document open now. Reassigning releases their lock (Tenant Administrator only). */
  lockedByName?: string | null;
  canOverride?: boolean;
  loading?: boolean;
}) {
  const [reviewerId, setReviewerId] = useState<string>('');
  const [comments, setComments] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (open) { setReviewerId(''); setComments(''); setReason(''); setTouched(false); } }, [open]);
  const locked = Boolean(lockedByName);
  const blocked = locked && !canOverride;
  const reasonRequired = reassign && locked;
  const invalidReviewer = reviewerId === '';
  const invalidReason = reasonRequired && reason.trim() === '';
  const self = reviewers.find((r) => r.isSelf && !r.disabledReason);
  const title = reassign ? 'Reassign Review' : 'Assign Review';

  const submit = () => {
    setTouched(true);
    if (invalidReviewer || invalidReason || blocked) return;
    if (reassign) onSubmit(reviewerId, comments.trim(), reason.trim());
    else onSubmit(reviewerId, comments.trim());
  };

  return (
    <DialogShell
      open={open}
      header={title}
      label={reassign ? 'Reassign review' : 'Assign review'}
      onClose={onClose}
      footer={(
        <>
          <ButtonComponent type="button" cssClass="secondary-button" onClick={onClose} disabled={submitting}>Cancel</ButtonComponent>
          <ButtonComponent
            type="button"
            cssClass="primary-button review-dialog__primary"
            disabled={submitting || blocked}
            onClick={submit}
          >
            {submitting ? (reassign ? 'Reassigning…' : 'Assigning…') : reassign ? 'Reassign' : 'Assign'}
          </ButtonComponent>
        </>
      )}
    >
      {reassign && currentAssigneeName ? <p className="review-dialog__hint">Assigned to <strong>{currentAssigneeName}</strong> now.</p> : null}
      {locked ? (
        <p role="note" className="review-dialog__warning">
          {lockedByName} has this document open. Reassigning releases their lock and their unsaved edits are lost.
          {blocked ? ' Only a Tenant Administrator can reassign a review that is open.' : ''}
        </p>
      ) : null}
      <div className="review-dialog__label-row">
        <label htmlFor="review-assign-reviewer">Reviewer *</label>
        {self && reviewerId !== self.id ? (
          <ButtonComponent type="button" cssClass="e-flat e-small" onClick={() => { setReviewerId(self.id); setTouched(true); }}>Assign to Me</ButtonComponent>
        ) : null}
      </div>
      <DropDownListComponent
        id="review-assign-reviewer"
        cssClass="review-dialog__select"
        placeholder={loading ? 'Loading reviewers…' : 'Select a reviewer'}
        allowFiltering
        filterBarPlaceholder="Search by name or role"
        dataSource={reviewers.map((item) => ({ id: item.id, text: reviewerText(item), isDisabled: Boolean(item.disabledReason) }))}
        fields={{ text: 'text', value: 'id', disabled: 'isDisabled' }}
        value={reviewerId || undefined}
        change={(args: { value?: unknown }) => { setReviewerId(args.value == null ? '' : String(args.value)); setTouched(true); }}
      />
      {touched && invalidReviewer && <p role="alert" className="review-dialog__error">A reviewer is required.</p>}
      <p className="review-dialog__hint">Only active users with a review role are listed. The count is the reviews each person holds now.</p>
      {reassign ? (
        <>
          <label htmlFor="review-assign-reason">Reason for reassigning{reasonRequired ? ' *' : ''}</label>
          <TextBoxComponent
            id="review-assign-reason"
            value={reason}
            placeholder="For example: John is on leave today"
            htmlAttributes={{ maxlength: '500' }}
            input={(args: { value?: string }) => setReason(args.value ?? '')}
            change={(args: { value?: string }) => { if ((args.value ?? '') !== reason) setReason(args.value ?? ''); }}
          />
          {touched && invalidReason && <p role="alert" className="review-dialog__error">A reason is required.</p>}
        </>
      ) : null}
      <label htmlFor="review-assign-comments">Comments for the Reviewer</label>
      <TextAreaComponent id="review-assign-comments" cssClass="review-dialog__textarea" value={comments} htmlAttributes={{ 'aria-label': 'Assignment comments', rows: '3', maxlength: '500' }} input={(args: { value?: string }) => setComments(args.value ?? '')} change={(args: { value?: string }) => setComments(args.value ?? '')} />
      <p className="review-dialog__hint">Saved in the review history and shown to the reviewer when they open the document.</p>
      {error && <p role="alert" className="review-dialog__error">{error}</p>}
    </DialogShell>
  );
}
