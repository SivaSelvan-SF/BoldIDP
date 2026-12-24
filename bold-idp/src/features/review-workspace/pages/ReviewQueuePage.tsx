// S-004R-HARDENING-03 (WP-CS004R-H03): enterprise reviewer work queue.
// Grid-first, one-click-to-review workbench aligned with ABBYY Vantage / Rossum /
// UiPath DU / Syntex / Hyperscience patterns.
//  - No Back To Repository (duplicate of left nav), no manual Refresh (auto refresh 30-60 s
//    with "Last Updated: HH:mm:ss"), no Open Repository in empty state (no buttons),
//    no status/confidence/assignee/date top-level filters (chips ARE the filter).
//  - Status filter row = Syncfusion ChipList (counts from Review Statistics API);
//    (search removed: the status KPI cards are the only filters).
//  - Slim grid: Document, Document Type, Confidence, Status, Updated, Actions(Review + dropdown).
//    Reason/Issues/Lock/Assignee move to the detail template (row expansion).
//  - Confidence: 90-100 green, 70-89 amber, <70 red. Status chips: warning/info/success/danger.

import { ConfidenceText, MISSING_TEXT, MetadataText, formatLifecycleStatus } from '@/shared/metadata';
import { OverflowTabs } from '@/shared/components/OverflowTabs';
import { DocumentNameCell } from '@/shared/components/DocumentNameCell';
import { useStableGridKey } from '../hooks/useStableGridKey';
import { useHoldHeight } from '../hooks/useHoldHeight';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, PaginationFooter } from '@/shared/components/PaginationFooter';
import { useCallback, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { SplitButtonComponent, type MenuEventArgs } from '@syncfusion/ej2-react-splitbuttons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DocumentHistoryPanel } from '@/features/history';
import { assignReview, getReviewWorkspace, reassignReview, releaseReviewLock } from '../api/reviewApi';
import { ReviewApiError, newCorrelationId } from '../api/reviewHttpClient';
import { AssignReviewDialog, ReleaseLockDialog } from '../components/ReviewOutcomeDialogs';
import { useAssignableReviewers } from '../assignment/useAssignableReviewers';
import { getSeenVersion, isAssignmentSeen, subscribeSeenAssignments } from '../assignment/seenAssignments';
import { ReviewOutcomeNotice } from '../components/ReviewOutcomeNotice';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useAppSelector } from '@/store/hooks';
import { keepPreviousData, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  GridComponent,
  ColumnsDirective,
  ColumnDirective,
  Inject,
  Sort,
  CardComponent,
  SkeletonComponent,
  ButtonComponent,
} from '../components/syncfusion';
import { QUEUE_EMPTY_MESSAGES, QUEUE_EMPTY_SEARCH_MESSAGE } from '../queue/queueExperience';
import { getReviewQueue, type ReviewQueueQuery } from '../api/reviewApi';
import { usePermissions } from '../permissions/usePermissions';
import { toPermissionMessage } from '../permissions/permissionErrors';
import { toQueueItemViewModel, type ReviewQueueItemViewModel } from '../mappers/reviewMappers';
import { repositoryConfidenceFor, useDocumentConfidenceIndex } from '../queries/documentConfidenceIndex';
import { assignedToMeQuery } from '../queries/assignedToMe.queries';
import { useReviewStatsQuery } from '../queries/reviewStats.queries';
import type { ReviewStatus } from '../types/review';
import { ExportStatusBadge } from '../fieldReview/ExportStatusBadge';
import { ReprocessingNotice } from '@/features/schema-management/workspace/components/ReprocessingStatus';
import { EXPORTS_ENABLED } from '../fieldReview/exportsFlag';
import { useExportStatusMap } from '../fieldReview/useExportStatusMap';

// Column widths in percent; each plan totals exactly 100. The Export column exists only in the Completed view.
// Schemas are not versioned, so the queue has no Version column.
// Columns: Document, Type, Schema, Classification Confidence, Status, Assigned to, [Export], Updated, Actions.
export const QUEUE_COLUMN_WIDTHS = { base: [17, 8, 17, 13, 11, 12, 10, 12], withExport: [16, 7, 15, 11, 9, 10, 11, 10, 11] } as const;
const AUTO_REFRESH_MS = 45_000; // 30-60 s window midpoint

/** 'Open' = everything still to review (Needs Review and In Review together), shown as "All". */
type ChipKey = ReviewStatus | 'MyWork' | 'Open';
// Completed and Rejected filters removed (finished reviews are on Documents › Completed / Rejected).
// "Assigned to me" (key MyWork) lists the open reviews assigned to the signed-in user.
// An old ?status=Approved / Rejected link falls back to Needs Review.
const CHIP_KEYS: ChipKey[] = ['NeedsReview', 'InReview', 'Open', 'MyWork'];
/** The first three are the work queue; the others (finished reviews and My Work) follow as secondary filters. */
const PRIMARY_CHIPS: ChipKey[] = ['NeedsReview', 'InReview', 'Open'];
const OPEN_STATUSES: ReviewStatus[] = ['NeedsReview', 'InReview'];
const chipQuery = (key: ChipKey) => (key === 'MyWork' ? { assignedTo: 'me' } : { status: key === 'Open' ? OPEN_STATUSES : [key] });
type ChipDef = { key: ChipKey; label: string; count: number };

function formatClock(date: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
}

/** Confidence bands: High >= 90, Medium 70-89, Low < 70. */
function confidenceTone(pct: number): 'good' | 'medium' | 'low' {
  if (pct >= 90) return 'good';
  if (pct >= 70) return 'medium';
  return 'low';
}

function confidenceLabel(t: 'good' | 'medium' | 'low') {
  return t === 'good' ? 'High' : t === 'medium' ? 'Medium' : 'Low';
}

const STATUS_CHIP_TONES: Record<string, 'warning' | 'info' | 'success' | 'danger'> = {
  NeedsReview: 'warning',
  InReview: 'info',
  Approved: 'success',
  Rejected: 'danger',
};

// Grid templates are module-level so their identity is stable across renders. Syncfusion renders them as
// React portals; re-creating them on every render can leave template cells empty after a data swap.
export const renderConfidenceCell = (row: ReviewQueueItemViewModel) => {
  // No server confidence shows the shared placeholder (via ConfidenceText), never a misleading 0% Low.
  if (row.confidencePct === null || row.confidencePct === undefined) return <ConfidenceText value={null} />;
  return (
    <span className={`review-queue__confidence review-queue__confidence--${confidenceTone(row.confidencePct)}`}>
      {row.confidencePct}% · {confidenceLabel(confidenceTone(row.confidencePct))}
    </span>
  );
};
export const renderClassificationConfidenceCell = (row: ReviewQueueItemViewModel) => <ConfidenceText value={row.classificationConfidenceRaw} />;
export const renderExtractionConfidenceCell = (row: ReviewQueueItemViewModel) => <ConfidenceText value={row.extractionConfidenceRaw} />;
export const renderReviewProgressCell = (row: ReviewQueueItemViewModel) => <span>{row.reviewProgress ?? '—'}</span>;
export const renderStatusCell = (row: ReviewQueueItemViewModel) => {
  const label = formatLifecycleStatus(row.statusLabel);
  return (
    <span
      className={`e-chip review-queue-chip review-queue-chip--${STATUS_CHIP_TONES[row.status] ?? 'neutral'}`}
      aria-label={label === MISSING_TEXT ? 'Status not available' : undefined}
    >
      {label}
    </span>
  );
};
export const renderDocumentNameCell = (row: ReviewQueueItemViewModel) => <DocumentNameCell name={row.name} fallback={row.id} />;
export const renderDocumentTypeCell = (row: ReviewQueueItemViewModel) => (
  <MetadataText value={row.documentType} missingLabel="Document type not available" />
);
export const renderSchemaNameCell = (row: ReviewQueueItemViewModel) => (
  <MetadataText value={row.schemaName} missingLabel="Schema name not available" />
);
export const renderExportCell = (row: ReviewQueueItemViewModel) => (row.exportStatus === undefined || row.exportStatus === null ? <span aria-label="No export">—</span> : <ExportStatusBadge status={row.exportStatus} />);
export const renderUpdatedCell = (row: ReviewQueueItemViewModel) => <span>{new Date(row.updatedAt).toLocaleString()}</span>;

/** "Assigned to" cell: Unassigned, You (New until you open it) or the assignee's name, plus who has it open now. */
export function AssigneeCell({ row, myId }: { row: ReviewQueueItemViewModel; myId?: string }) {
  const mine = Boolean(myId) && row.assigneeId === myId;
  const isNew = mine && !isAssignmentSeen(myId, row.id);
  const openBy = row.isLocked ? (row.lockedByName ?? 'someone') : null;
  if (!row.assignee) {
    return (
      <span className="review-queue__assignee">
        <span className="e-chip review-queue-chip review-queue-chip--neutral">Unassigned</span>
        {openBy ? <small>Open now: {openBy}</small> : null}
      </span>
    );
  }
  return (
    <span className="review-queue__assignee" title={row.assignee}>
      <b>{mine ? 'You' : row.assignee}</b>
      {isNew ? <span className="nav-badge--new">New</span> : null}
      {openBy ? <small>Open now: {mine && openBy === row.assignee ? 'you' : openBy}</small> : null}
    </span>
  );
}

export function ReviewQueuePage() {
  const { canRead } = usePermissions();
  if (!canRead) {
    return (
      <div className="review-queue" aria-label="Review queue">
        <h1>Review Queue</h1>
        <p role="alert">You do not have permission to view the review queue.</p>
      </div>
    );
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return <ReviewQueueWorkbench />;
}

function ReviewQueueWorkbench() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // URL is the source of truth for the selected filter: /reviews/queue?status=NeedsReview
  const urlStatus = searchParams.get('status') as ChipKey | null;
  const activeChip: ChipKey = urlStatus && CHIP_KEYS.includes(urlStatus) ? urlStatus : 'NeedsReview';
  // Queue state lives in the URL so returning from a review restores filter/search/sort/page.
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const pageSize = (PAGE_SIZE_OPTIONS as readonly number[]).includes(Number(searchParams.get('pageSize'))) ? Number(searchParams.get('pageSize')) : DEFAULT_PAGE_SIZE;
  const search = '';
  const sortField = searchParams.get('sort') ?? '';
  const sortDir = searchParams.get('dir') === 'desc' ? 'desc' : 'asc';
  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    next.set('status', activeChip);
    Object.entries(patch).forEach(([k, v]) => (v === null || v === '' ? next.delete(k) : next.set(k, v)));
    setSearchParams(next);
  };
  const setPage = (fn: (p: number) => number) => updateParams({ page: String(fn(page)) });
  const setPageSize = (n: number) => updateParams({ pageSize: String(n), page: null });
  const SORT_API: Record<string, NonNullable<ReviewQueueQuery['sortBy']>> = {
    name: 'documentName', confidencePct: 'confidence', updatedAt: 'updatedAt',
  };

  // Chip counts come from the same queue endpoint/filters as the list (pageSize 1 -> totalCount),
  // so a chip count can never disagree with the rows shown under it. Stats are only a fallback, requested when a count fails.
  // "All" is Needs Review plus In Review, and "Assigned to me" comes from the list the sidebar already loads.
  const refresh = { staleTime: 0, refetchOnMount: 'always' as const, refetchInterval: AUTO_REFRESH_MS };
  const statusCountQueries = useQueries({
    queries: OPEN_STATUSES.map((key) => ({
      queryKey: ['reviewQueue', 'count', key],
      queryFn: async ({ signal }: { signal?: AbortSignal }) => {
        const res = await getReviewQueue(
          { page: 1, pageSize: 1, ...chipQuery(key) },
          signal,
        );
        return res.data.totalCount;
      },
      ...refresh,
    })),
  });
  const myWorkQuery = useQuery({ ...assignedToMeQuery, ...refresh });
  const [needsReviewCount, inReviewCount] = statusCountQueries.map((q) => q.data);
  const chipCounts: Partial<Record<ChipKey, number>> = {
    NeedsReview: needsReviewCount,
    InReview: inReviewCount,
    Open: needsReviewCount != null && inReviewCount != null ? needsReviewCount + inReviewCount : undefined,
    MyWork: myWorkQuery.data?.total,
  };
  const statsQuery = useReviewStatsQuery({ needed: statusCountQueries.some((q) => q.isError && q.data === undefined) });
  const byStatus: Record<string, number> = (statsQuery.data?.byStatus ?? {}) as Record<string, number>;
  const chipLabels: Record<ChipKey, string> = {
    NeedsReview: 'Needs Review', InReview: 'In Review', Open: 'All', Approved: 'Completed', Rejected: 'Rejected', MyWork: 'Assigned to Me',
  };
  const chips: ChipDef[] = CHIP_KEYS.map((key) => ({
    key,
    label: chipLabels[key],
    count: chipCounts[key] ?? (key === 'MyWork' ? 0 : key === 'Open' ? (byStatus.NeedsReview ?? 0) + (byStatus.InReview ?? 0) : byStatus[key] ?? 0),
  }));

  // Primitive-only key: reloads on status / page / pageSize change.
  const queueQuery = useQuery({
    queryKey: ['reviewQueue', activeChip, page, pageSize, search, sortField, sortDir],
    queryFn: async ({ signal }) => {
      const res = await getReviewQueue(
        {
          page,
          pageSize,
          ...(search ? { search } : {}),
          ...(SORT_API[sortField] ? { sortBy: SORT_API[sortField], sortDirection: sortDir } : {}),
          ...chipQuery(activeChip),
        },
        signal,
      );
      return {
        // Raw rows are kept; they are mapped below so the confidence can come from the repository (single source).
        rawItems: res.data.items,
        totalCount: res.data.totalCount,
      };
    },
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval: AUTO_REFRESH_MS,
  });

  // Rebuild the grid only when the rows actually changed. Keying on the fetch timestamp rebuilt it on every
  // 45 s refresh and focus refetch even when the data was identical, which showed up as a flash.
  const confidenceIndex = useDocumentConfidenceIndex();
  // Export status is shown only for the Completed (Approved) view; other views never request it.
  const showExport = EXPORTS_ENABLED && activeChip === 'Approved';
  const exportMap = useExportStatusMap(showExport);
  const mappedItems = useMemo(
    () => (queueQuery.data?.rawItems ?? []).map((item) => {
      const row = toQueueItemViewModel(item, repositoryConfidenceFor(item, confidenceIndex.data));
      return showExport ? { ...row, exportStatus: exportMap.get(row.documentId ?? '') ?? 'NotExported' } : row;
    }),
    [queueQuery.data?.rawItems, confidenceIndex.data, showExport, exportMap],
  );
  const rowsSignature = mappedItems.map((row) => `${row.id}:${row.status}:${row.updatedAt}:${row.assignee ?? ''}:${row.isLocked ? 'L' : ''}:${row.exportStatus ?? ''}:${row.confidencePct}:${row.documentType}:${row.schemaName}:${row.schemaVersion}`).join('|');
  const gridKey = useStableGridKey(`${activeChip}-${page}-${pageSize}-${rowsSignature}`, queueQuery.isPlaceholderData);
  const gridHold = useHoldHeight<HTMLDivElement>(gridKey);
  const items = mappedItems;
  // Minimum pixel widths (Document, Type, Schema, Version, Classification Confidence, Status, [Export], Updated, Actions).
  const qmin = (i: number) => (showExport ? [150, 80, 130, 140, 190, 120, 100, 120, 160] : [140, 80, 120, 120, 190, 110, 110, 140])[i];
  const qw = (i: number) => `${(showExport ? QUEUE_COLUMN_WIDTHS.withExport : QUEUE_COLUMN_WIDTHS.base)[i]}%`;
  const totalCount = queueQuery.data?.totalCount ?? 0;
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const lastUpdated = queueQuery.dataUpdatedAt ? new Date(queueQuery.dataUpdatedAt) : null;

  const selectChip = (key: ChipKey) => {
    setSearchParams({ status: key });
  };

  const openReview = (reviewId: string) =>
    navigate(`/reviews/${reviewId}/workspace`, { state: { fromQueue: `?${searchParams.toString() || `status=${activeChip}`}` } });

  const [historyDocId, setHistoryDocId] = useState<string | null>(null);
  const closeHistory = useCallback(() => setHistoryDocId(null), []);
  const openHistory = async (reviewId: string) => {
    try {
      const res = await getReviewWorkspace(reviewId);
      setHistoryDocId(res.data.review.documentId);
    } catch {
      openReview(reviewId);
    }
  };

  // Assign / Reassign opens the dialog in place (it used to navigate to the review). The queue row has no
  // rowVersion, so it is read from the review workspace first and sent with the request (optimistic concurrency).
  const { canAssign, canManage, canForceUnlock } = usePermissions();
  const queryClient = useQueryClient();
  const authUser = useAppSelector((state) => state.auth.user);
  const [assignTarget, setAssignTarget] = useState<{
    reviewId: string;
    rowVersion: string;
    reassign: boolean;
    assigneeId: string | null;
    assigneeName: string | null;
    lockedByName: string | null;
  } | null>(null);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [queueNotice, setQueueNotice] = useState<string | null>(null);
  const directory = useAssignableReviewers(
    canAssign && assignTarget !== null,
    authUser ? { id: authUser.userId, displayName: authUser.userName } : null,
    assignTarget?.assigneeId,
  );
  const closeAssign = useCallback(() => { setAssignTarget(null); setAssignError(null); }, []);

  const openAssign = async (row: ReviewQueueItemViewModel) => {
    setQueueNotice(null);
    try {
      const res = await getReviewWorkspace(row.id);
      const review = res.data.review;
      // Someone else has it open: the dialog explains that reassigning releases their lock (Tenant Administrator only).
      const lockedByOther = Boolean(review.lock) && !review.lock?.isOwnedByCaller;
      setAssignError(null);
      setAssignTarget({
        reviewId: row.id,
        rowVersion: review.rowVersion,
        reassign: Boolean(review.assignedTo),
        assigneeId: review.assignedTo,
        assigneeName: review.assignedToName ?? null,
        lockedByName: lockedByOther ? (review.lock?.lockedByName || 'Another reviewer') : null,
      });
    } catch (error) {
      setQueueNotice(error instanceof ReviewApiError && error.status === 403
        ? 'You do not have permission to assign this review.'
        : 'Unable to load the review for assignment. Please try again.');
    }
  };

  const submitAssign = async (reviewerId: string, comments: string, reason?: string) => {
    if (!assignTarget) return;
    setAssignSubmitting(true);
    setAssignError(null);
    try {
      if (assignTarget.reassign) {
        await reassignReview(assignTarget.reviewId, { toReviewerId: reviewerId, reason: reason || 'Reassigned from review queue', notes: comments || undefined, rowVersion: assignTarget.rowVersion, correlationId: newCorrelationId() });
      } else {
        await assignReview(assignTarget.reviewId, { reviewerId, notes: comments || undefined, rowVersion: assignTarget.rowVersion, correlationId: newCorrelationId() });
      }
      setAssignTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
      await queryClient.invalidateQueries({ queryKey: ['reviews'] });
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
    } catch (error) {
      setAssignError(error instanceof ReviewApiError
        ? error.status === 409 ? 'This review changed since it was loaded. Close this dialog and try again.'
          : error.status === 403 ? 'You do not have permission to assign this review.'
            : error.status === 422 ? (error.problem?.detail ?? error.problem?.title ?? 'The assignment failed validation.')
              : error.message
        : 'Unable to assign this review.');
    } finally {
      setAssignSubmitting(false);
    }
  };

  const [releaseTarget, setReleaseTarget] = useState<ReviewQueueItemViewModel | null>(null);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [releasing, setReleasing] = useState(false);
  const confirmRelease = async () => {
    if (!releaseTarget) return;
    setReleasing(true);
    setReleaseError(null);
    try {
      await releaseReviewLock(releaseTarget.id, { reason: 'admin' });
      setReleaseTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
      await queryClient.invalidateQueries({ queryKey: ['reviews'] });
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
    } catch (error) {
      setReleaseError(error instanceof ReviewApiError && error.status === 403
        ? 'You do not have permission to release this lock.'
        : 'Unable to release the lock. Please try again.');
    } finally {
      setReleasing(false);
    }
  };

  const openDocumentViewer = async (reviewId: string) => {
    try {
      const res = await getReviewWorkspace(reviewId);
      const docId = res.data.review.documentId;
      navigate(`/documents/${docId}/viewer`);
    } catch {
      // Document id could not be resolved; stay on the queue rather than open a wrong document.
    }
  };

  // Latest handlers live in a ref so renderActions can keep a stable identity.
  const actionsRef = useRef({ openReview, openHistory, openDocumentViewer, openAssign, canAssign, canManage, canForceUnlock, askRelease: setReleaseTarget, myId: authUser?.userId });
  actionsRef.current = { openReview, openHistory, openDocumentViewer, openAssign, canAssign, canManage, canForceUnlock, askRelease: setReleaseTarget, myId: authUser?.userId };

  // Who the review is assigned to, "You" for the signed-in user (marked New until opened), and who has it open now.
  const myId = authUser?.userId;
  const seenVersion = useSyncExternalStore(subscribeSeenAssignments, getSeenVersion);
  const renderAssigneeCell = useCallback(
    (row: ReviewQueueItemViewModel) => <AssigneeCell row={row} myId={myId} />,
    // seenVersion re-renders the cells after a review is marked seen in this tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [myId, seenVersion],
  );

  const renderActions = useCallback((row: ReviewQueueItemViewModel) => {
    // Phase 6: Continue Review remains the dedicated primary button.
    // Actions menu contains only secondary actions without duplicating primary action:
    // Assign/Reassign (opens a dialog), View History, Open Document.
    const items = [
      { id: 'openDocument', text: 'Open Document' },
      { id: 'history', text: 'View History' },
      ...(actionsRef.current.canAssign && (row.status === 'NeedsReview' || row.status === 'InReview') ? [{ id: 'assign', text: row.assignee ? 'Reassign Review' : 'Assign Review' }] : []),
      ...(actionsRef.current.canForceUnlock && row.isLocked && (row.status === 'NeedsReview' || row.status === 'InReview') ? [{ id: 'releaseLock', text: 'Release Review Lock' }] : []),
    ];
    const isOpen = row.status === 'NeedsReview' || row.status === 'InReview';
    // Assigned to someone else: the user can only look at it (admins can still work on it).
    const assignedToOther = Boolean(row.assigneeId) && row.assigneeId !== actionsRef.current.myId && !actionsRef.current.canManage;
    const primaryLabel = isOpen && !assignedToOther ? 'Review' : 'View';
    return (
      <div className="review-queue__actions">
        <SplitButtonComponent
          items={items}
          cssClass="e-outline review-queue__split"
          content={primaryLabel}
          click={() => actionsRef.current.openReview(row.id)}
          select={(args: MenuEventArgs) => {
            if (args.item.id === 'history') void actionsRef.current.openHistory(row.id);
            else if (args.item.id === 'openDocument') void actionsRef.current.openDocumentViewer(row.id);
            else if (args.item.id === 'assign') void actionsRef.current.openAssign(row);
            else if (args.item.id === 'releaseLock') { setReleaseError(null); actionsRef.current.askRelease(row); }
            else actionsRef.current.openReview(row.id);
          }}
        />
      </div>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="review-queue review-queue--workbench" aria-label="Review queue">
      <ReviewOutcomeNotice />
      <ReprocessingNotice />
      <header className="review-queue__header">
        <h1>Review Queue</h1>
        <p className="review-queue__subtitle">Review and validate extracted documents</p>
        {queueNotice ? <p role="alert" className="review-dialog__error">{queueNotice}</p> : null}
        {lastUpdated && (
          <span className="review-queue__last-updated" aria-live="polite">
            Last Updated: {formatClock(lastUpdated)}
          </span>
        )}
      </header>

      <OverflowTabs className="review-queue__filters" aria-label="Filter by review status">
        {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              role="tab"
              aria-selected={activeChip === c.key}
              aria-label={`${c.label}: ${c.count}`}
              title={c.key === 'Open' ? 'Needs Review and In Review' : undefined}
              className={`e-btn e-small review-queue__filter${PRIMARY_CHIPS.includes(c.key) ? '' : ' review-queue__filter--secondary'}${c.key === 'Approved' ? ' review-queue__filter--first-secondary' : ''}${activeChip === c.key ? ' e-primary review-queue__filter--active' : ''}`}
              onClick={() => selectChip(c.key)}
            >
              <span className="review-queue__filter-label">{c.label}</span>
              <span className="review-queue__filter-count">{c.count}</span>
            </button>
        ))}
      </OverflowTabs>

      {queueQuery.isError ? (
        <CardComponent>
          <div role="alert" className="review-queue__error">
            <p>{queueQuery.error instanceof Error ? queueQuery.error.message : 'Unable to load the review queue.'}</p>
            <ButtonComponent onClick={() => { void queueQuery.refetch(); }}>Retry</ButtonComponent>
          </div>
        </CardComponent>
      ) : queueQuery.isPending ? (
        <div role="status" aria-label="Loading review queue…">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonComponent key={i} width="100%" height="44px" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <CardComponent>
          <div className="review-queue__empty" aria-live="polite">
            {(() => {
              const message = search ? QUEUE_EMPTY_SEARCH_MESSAGE : QUEUE_EMPTY_MESSAGES[activeChip];
              return (
                <>
                  <h2>{message.title}</h2>
                  <p>{message.description}</p>
                  <div className="review-queue__empty-actions">
                    {!search && activeChip === 'NeedsReview' ? <ButtonComponent onClick={() => selectChip('MyWork')}>View My Work</ButtonComponent> : null}
                    {!search && activeChip !== 'NeedsReview' ? <ButtonComponent onClick={() => selectChip('NeedsReview')}>View Needs Review</ButtonComponent> : null}
                    {!search ? <ButtonComponent onClick={() => navigate(AppRoutes.documentsRepository)}>Open Documents</ButtonComponent> : null}
                  </div>
                </>
              );
            })()}
          </div>
        </CardComponent>
      ) : (
        <>
          <CardComponent>
            <div className="review-queue__card">
            <h2 className="review-queue__card-title">Review Work Queue</h2>
            <div
              className={`repository-grid-shell review-queue__grid${queueQuery.isPlaceholderData ? ' review-queue__grid--loading' : ''}`}
              aria-label="Review work items"
              aria-busy={queueQuery.isPlaceholderData}
              ref={gridHold.ref}
              style={{ cursor: 'default', '--grid-min-width': `${[0, 1, 2, 3, 4, 5, 6, 7, 8].slice(0, showExport ? 9 : 8).reduce((sum, i) => sum + qmin(i), 0) + 8}px`, ...gridHold.style } as CSSProperties}
            >
              <GridComponent
                id="review-queue-grid"
                key={gridKey}
                sortSettings={sortField ? { columns: [{ field: sortField, direction: sortDir === 'desc' ? 'Descending' : 'Ascending' }] } : undefined}
                actionComplete={(args: { requestType?: string; columnName?: string; direction?: string }) => {
                  if (args.requestType === 'sorting') {
                    updateParams(args.columnName && args.direction
                      ? { sort: args.columnName, dir: args.direction === 'Descending' ? 'desc' : 'asc', page: null }
                      : { sort: null, dir: null });
                  }
                }}
                dataSource={items}
                allowPaging={false}
                allowSorting
                height="auto"
                gridLines="Horizontal"
                rowHeight={44}
              >
                <ColumnsDirective>
                  <ColumnDirective field="name" headerText="Document" width={qw(0)} minWidth={qmin(0)} customAttributes={{ class: 'document-name-cell' }} template={renderDocumentNameCell} />
                  <ColumnDirective field="documentType" headerText="Type" width={qw(1)} minWidth={qmin(1)} template={renderDocumentTypeCell} />
                  <ColumnDirective field="schemaName" headerText="Schema" width={qw(2)} minWidth={qmin(2)} template={renderSchemaNameCell} />
                  <ColumnDirective
                    field="confidencePct"
                    headerText="Classification Confidence"
                    width={qw(3)} minWidth={qmin(3)}
                    template={renderConfidenceCell}
                  />
                  {/* HIDDEN (not ready): Classification, Extraction and Review Progress columns. Cell renderers are kept above; uncomment to restore.
                  <ColumnDirective field="classificationConfidencePct" headerText="Classification" width="9%" allowSorting={false} template={renderClassificationConfidenceCell} />
                  <ColumnDirective field="extractionConfidencePct" headerText="Extraction" width="9%" allowSorting={false} template={renderExtractionConfidenceCell} />
                  <ColumnDirective field="reviewProgress" headerText="Review Progress" width="9%" allowSorting={false} template={renderReviewProgressCell} />
                  */}
                  <ColumnDirective
                    field="status"
                    headerText="Status"
                    width={qw(4)} minWidth={qmin(4)}
                    template={renderStatusCell}
                  />
                  <ColumnDirective field="assignee" headerText="Assigned To" width={qw(5)} minWidth={qmin(5)} allowSorting={false} template={renderAssigneeCell} />
                  {showExport && <ColumnDirective field="exportStatus" headerText="Export" width={qw(6)} minWidth={qmin(6)} allowSorting={false} template={renderExportCell} />}
                  <ColumnDirective
                    field="updatedAt"
                    headerText="Updated"
                    width={qw(showExport ? 7 : 6)} minWidth={qmin(showExport ? 7 : 6)}
                    template={renderUpdatedCell}
                  />
                  <ColumnDirective
                    headerText="Actions"
                    width={qw(showExport ? 8 : 7)} minWidth={qmin(showExport ? 8 : 7)}
                    allowSorting={false}
                    template={renderActions}
                  />
                </ColumnsDirective>
                <Inject services={[Sort]} />
              </GridComponent>
            </div>
            </div>
          </CardComponent>

          <PaginationFooter
            isLoading={queueQuery.isPlaceholderData || queueQuery.isPending}
            page={page}
            pageCount={pageCount}
            pageSize={pageSize}
            totalCount={totalCount}
            itemCount={items.length}
            noun="documents"
            onPageChange={(next) => setPage(() => next)}
            onPageSizeChange={setPageSize}
          />
        </>
      )}
          <ReleaseLockDialog
            open={releaseTarget !== null}
            documentName={releaseTarget?.name}
            submitting={releasing}
            error={releaseError}
            onConfirm={() => void confirmRelease()}
            onClose={() => setReleaseTarget(null)}
          />
          <AssignReviewDialog
            open={Boolean(assignTarget)}
            onClose={closeAssign}
            submitting={assignSubmitting}
            reviewers={directory.reviewers}
            loading={directory.loading}
            reassign={assignTarget?.reassign ?? false}
            currentAssigneeName={assignTarget?.assigneeName}
            lockedByName={assignTarget?.lockedByName}
            canOverride={canManage}
            error={assignError}
            onSubmit={(reviewerId, comments, reason) => { void submitAssign(reviewerId, comments, reason); }}
          />
          {historyDocId ? <DocumentHistoryPanel documentId={historyDocId} open onClose={closeHistory} /> : null}
    </div>
  );
}
