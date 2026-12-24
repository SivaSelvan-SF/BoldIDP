import type { DocumentMetadata } from '@/shared/metadata';
// S-004R review API DTOs and enums.
// Source: openspec/architecture/review-experience/S-004R-Enterprise-Review-Experience.md §21.3 (server spec v2.0 wins on conflict).
// Server contract facts: base /api/v1, JSON camelCase, enums PascalCase strings, ids guid,
// timestamps ISO 8601 UTC, rowVersion opaque base64 string (never parsed).

export type ReviewStatus = 'NeedsReview' | 'InReview' | 'Approved' | 'Rejected';

/** V1 field review statuses first; Missing / Modified are legacy server values still accepted (see fieldReview.ts). */
export type FieldValidationStatus = 'AutoAccepted' | 'NeedsReview' | 'Validated' | 'Corrected' | 'Missing' | 'Modified';

export type ReviewReason =
  | 'LowConfidence'
  | 'MissingRequiredField'
  | 'ValidationError'
  | 'ClassificationUncertain'
  | 'ManualReviewRequired';

export type ReviewAuditEventType =
  | 'ReviewCreated'
  | 'ReviewAssigned'
  | 'ReviewReassigned'
  | 'ReviewStarted'
  | 'ReviewLocked'
  | 'ReviewUnlocked'
  | 'ReviewDraftSaved'
  | 'FieldModified'
  | 'ReviewApproved'
  | 'ReviewRejected'
  | 'ReviewSuperseded';

export interface LocationMetadata {
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExtractionField {
  fieldId: string;
  fieldName: string;
  fieldValue: string | null;
  /** 0..1 (server contract); the existing legacy grid shows 0..100 — mapping happens in the view model, not here. */
  confidence: number;
  source: string;
  pageNumber: number | null;
  validationStatus: FieldValidationStatus;
  locationMetadata: LocationMetadata | null;
  /** V1 optional field-review metadata; absent on older servers. */
  reviewReason?: string | null;
  /** Server-derived lifecycle: AutoAccepted for a value accepted by threshold, Validated only after a reviewer confirmed it. */
  reviewState?: string | null;
  originalValue?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  /** Place on the package schema (S005R FR-7D.1): dotted path such as `LineItems.Amount`; null when unplaced. Absent on older servers. */
  schemaPath?: string | null;
  /** 1-based row inside a table. */
  rowIndex?: number | null;
  required?: boolean;
  /** REQ-3: the label as written on the document when schema matching renamed the field. */
  sourceLabel?: string | null;
  /** The value was filled in by AI, also after the reviewer confirmed it. Absent on older servers. */
  filledByAi?: boolean;
}

/** One node of the schema as the review data form shows it (ABBYY Vantage Manual Review). */
export interface ReviewSchemaNode {
  path: string;
  name: string;
  displayName: string;
  kind: 'field' | 'table' | 'group';
  required: boolean;
  children: ReviewSchemaNode[];
}

/** A stored validation rule that a field fails (server re-evaluates on every load). */
export interface ReviewValidationIssue {
  fieldName: string;
  ruleId: string;
  code: string;
  severity: 'error' | 'warning' | 'info' | string;
  message: string;
  /** The failing field's schema path and 1-based row (FR-7D.6), so a column error marks exactly its cell. */
  schemaPath?: string | null;
  rowIndex?: number | null;
  /** Other fields the rule reads (e.g. Subtotal and Tax for Total = Subtotal + Tax); the message shows on all of them. */
  relatedFields?: string[] | null;
  /** 'notEvaluated': an input was missing, so the rule did not run. It never blocks approval. Absent means the rule ran and failed. */
  evaluation?: 'failed' | 'notEvaluated' | null;
}

export interface ReviewSummary {
  totalFields: number;
  validatedFields: number;
  needsReviewFields: number;
  missingFields: number;
  modifiedFields: number;
  issueCount: number;
  overallConfidence: number;
}

export interface ReviewQueueItem {
  reviewId: string;
  /** Present when the server includes it; lets the queue show the same confidence as the Documents grid. */
  documentId?: string;
  documentName: string;
  reviewReason: ReviewReason;
  issueCount: number;
  confidence: number;
  reviewStatus: ReviewStatus;
  updatedAt: string;
  assignedTo?: string;
  assignedToName?: string;
  lockedBy?: string;
  /** Name of the person who has the document open now; absent on older servers. */
  lockedByName?: string | null;
  /** V1 optional columns; absent on older servers. */
  classificationConfidence?: number | null;
  extractionConfidence?: number | null;
  reviewedFields?: number | null;
  totalFields?: number | null;
  /** Server metadata (S005R FR-12). Absent or null until the server has assigned it. */
  documentType?: DocumentMetadata['documentType'];
  schemaName?: DocumentMetadata['schemaName'];
  schemaVersion?: DocumentMetadata['schemaVersion'];
}

export interface ReviewQueueResponse {
  items: ReviewQueueItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface ReviewLock {
  lockedBy: string;
  lockedByName: string;
  acquiredAt: string;
  expiresAt: string;
  isOwnedByCaller: boolean;
}

export interface ReviewDetail {
  reviewId: string;
  documentId: string;
  extractionId: string;
  documentName: string;
  /** Server metadata (S005R FR-12). Absent or null until the server has assigned it. */
  documentType?: DocumentMetadata['documentType'];
  schemaName?: DocumentMetadata['schemaName'];
  schemaVersion?: DocumentMetadata['schemaVersion'];
  classificationConfidence?: DocumentMetadata['classificationConfidence'];
  /** Persisted document status from the server. Separate from reviewStatus. */
  documentStatus?: DocumentMetadata['lifecycleStatus'];
  reviewStatus: ReviewStatus;
  reviewReason: ReviewReason;
  reasons: ReviewReason[];
  assignedTo: string | null;
  assignedToName: string | null;
  /** When it was assigned, who assigned it and the comment left with it; absent on older servers. */
  assignedAt?: string | null;
  assignedByName?: string | null;
  assignmentNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  lock: ReviewLock | null;
  notes: string | null;
  rowVersion: string;
  /** V1 optional export lifecycle info; absent on older servers. */
  exportStatus?: string | null;
  exportDestination?: string | null;
  exportMappingName?: string | null;
  exportLastAttemptAt?: string | null;
  exportFailureMessage?: string | null;
  exportRetryAvailable?: boolean | null;
}

export interface ReviewViewer {
  documentUrl: string;
  contentType: string;
  pageCount: number;
  coordinateUnit: 'points' | 'normalized';
}

/** Rules re-evaluated on the current values (workspace load and POST /reviews/{id}/validate). */
export interface ReviewWorkspaceValidation {
  highlightFailedFields?: boolean;
  exportBlocked?: boolean;
  issues?: ReviewValidationIssue[];
}

/** 0001: why the document's schema needs a person, and the enabled schemas that fit almost equally well (score 0-100). */
export interface ReviewSchemaChoice {
  reason: 'BelowThreshold' | 'CloseToBuiltIn' | 'PersonPicks' | 'PickedByPerson';
  mustPick: boolean;
  candidates: Array<{ schemaName: string; documentType: string; builtIn: boolean; score: number; current: boolean }>;
}

export interface ChooseReviewSchemaRequest extends ReviewLockSessionFields {
  schemaName: string;
  rowVersion: string;
  correlationId?: string;
}

/** `reprocessing`: another schema was picked, so this review was replaced and the document gets a new one. */
export interface ChooseReviewSchemaResponse {
  reviewId: string;
  documentId: string;
  schemaName: string;
  reprocessing: boolean;
}

export interface ReviewWorkspaceResponse {
  review: ReviewDetail;
  summary: ReviewSummary;
  viewer: ReviewViewer;
  fields: ExtractionField[];
  validation?: ReviewWorkspaceValidation | null;
  structure?: ReviewSchemaNode[] | null;
  /** REQ-2: the package version this review is pinned to. */
  packageVersion?: string | null;
  schemaChoice?: ReviewSchemaChoice | null;
}

export interface FieldChange {
  fieldId: string;
  fieldValue: string | null;
  /** V1: Validate = value confirmed unchanged; Edit = value corrected. Omitted by older clients. Client-side only; never sent. */
  reviewAction?: 'Validate' | 'Edit';
  /**
   * Sent to the server (ModifiedFieldDto.action). Validate confirms the current value and needs no fieldValue; without an action a
   * fieldValue is required (an empty string clears the field).
   */
  action?: 'Validate' | 'Correct';
  locationMetadata?: LocationMetadata;
}

/** Add a row to a table, or delete one (1-based `rowIndex`). Sent with the draft and applied by the server. */
export interface RowOperation {
  operation: 'Add' | 'Delete';
  tablePath: string;
  rowIndex?: number;
}

export interface SaveReviewDraftRequest extends ReviewLockSessionFields {
  modifiedFields: FieldChange[];
  rowOperations?: RowOperation[];
  notes?: string;
  rowVersion: string;
  correlationId: string;
}

export interface SaveReviewDraftResponse {
  reviewId: string;
  reviewStatus: ReviewStatus;
  summary: ReviewSummary;
  savedAt: string;
  rowVersion: string;
}

export interface ReviewLockResponse {
  reviewId: string;
  lockedBy: string;
  lockedByName: string;
  acquiredAt: string;
  expiresAt: string;
  reviewStatus: ReviewStatus;
  /** Phase 1 session lock (older servers omit these). */
  sessionId?: string;
  lockGeneration?: number;
  leaseSeconds?: number;
  heartbeatSeconds?: number;
  inactivityWarningSeconds?: number;
  inactivityTimeoutSeconds?: number;
}

/** Identifies the lock session a mutation was made under (the server checks it when present). */
export interface ReviewLockSessionFields {
  sessionId?: string;
  lockGeneration?: number;
}

export type ReviewUnlockReason = 'exit' | 'logout' | 'pageClose' | 'admin';

export interface ReviewHeartbeatResponse {
  expiresAt: string;
  inactivityDeadline?: string;
}

export interface ApproveReviewRequest extends ReviewLockSessionFields {
  modifiedFields?: FieldChange[];
  notes?: string;
  rowVersion: string;
  correlationId: string;
  /** Why error-severity rules are overridden; needs Review.Override. */
  overrideReason?: string;
}

export interface ApproveReviewResponse {
  reviewId: string;
  reviewStatus: 'Approved';
  approvedBy: string;
  approvedAt: string;
  summary: ReviewSummary;
  /** Document lifecycle status after the server finished the transition (optional; older servers omit it). */
  documentStatus?: string;
}

export interface RejectReviewRequest extends ReviewLockSessionFields {
  reason: string;
  /** Optional; the reject dialog no longer asks for comments. */
  notes?: string;
  rowVersion: string;
  correlationId: string;
}

export interface RejectReviewResponse {
  reviewId: string;
  reviewStatus: 'Rejected';
  rejectedBy: string;
  rejectedAt: string;
  reason: string;
  documentStatus?: string;
}

/** GET /reviews/reviewers: someone a review can be assigned to, with the open reviews they hold now. */
export interface AssignableReviewer {
  userId: string;
  name: string;
  email: string;
  roles: string[];
  openReviews: number;
}

export interface AssignReviewRequest {
  reviewerId: string;
  notes?: string;
  rowVersion: string;
  correlationId?: string;
}

export interface AssignReviewResponse {
  reviewId: string;
  assignedTo: string;
  assignedToName: string;
  assignedAt: string;
  reviewStatus: ReviewStatus;
}

export interface ReassignReviewRequest {
  toReviewerId: string;
  reason: string;
  notes?: string;
  rowVersion: string;
  correlationId?: string;
}

export interface ReassignReviewResponse {
  reviewId: string;
  previousReviewer: string;
  newReviewer: string;
  reassignedAt: string;
  reviewStatus: ReviewStatus;
}

export interface FieldSnapshot {
  fieldValue: string | null;
  validationStatus: FieldValidationStatus;
  locationMetadata: LocationMetadata | null;
}

export interface ReviewAuditEntry {
  auditId: string;
  reviewId: string;
  tenantId: string;
  eventType: ReviewAuditEventType;
  occurredAt: string;
  actor: { id: string; name: string; role: string };
  fieldChanges?: {
    fieldId: string;
    fieldName: string;
    before: FieldSnapshot;
    after: FieldSnapshot;
  }[];
  changes?: Record<string, { before: unknown; after: unknown }>;
  context?: { correlationId?: string; ipAddress?: string };
  /** Raw signed metadata (e.g. forced: "True" on an unlock). */
  metadata?: Record<string, string>;
}

export interface ReviewAuditResponse {
  items: ReviewAuditEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface ReviewStatsResponse {
  byStatus: Record<ReviewStatus, number>;
  byReason: Record<ReviewReason, number>;
  averageReviewDurationSeconds: number | null;
  oldestNeedsReviewAt: string | null;
}

/** §21.2 queue query parameters. */
export interface ReviewQueueQuery {
  page?: number;
  pageSize?: number;
  status?: ReviewStatus[];
  reason?: ReviewReason[];
  assignedTo?: string;
  search?: string;
  updatedFrom?: string;
  updatedTo?: string;
  sortBy?: 'issueCount' | 'confidence' | 'documentName' | 'updatedAt' | 'priority';
  sortDirection?: 'asc' | 'desc';
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  correlationId?: string;
  errors?: { field: string; message: string; code: string }[];
  lockedBy?: string;
  expiresAt?: string;
  currentStatus?: ReviewStatus;
}