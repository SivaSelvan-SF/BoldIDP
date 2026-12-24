import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useHasPermission } from '@/app/access/SectionGuard';
import { AppCard, AppGrid, AppPage } from '@/shared/components/Shell';
import { EmptyState, ErrorState } from '@/shared/components/StateViews';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, PaginationFooter } from '@/shared/components/PaginationFooter';
import { StatusBadge } from '@/features/document-status';
import { DocumentNameCell } from '@/shared/components/DocumentNameCell';
import { ConfidenceText, MetadataText } from '@/shared/metadata';
import { columnAlign, columnMinWidth, columnWidth, REPOSITORY_GRID_MIN_WIDTH } from './repositoryColumns';
import { useReprocessingDocuments } from '@/features/schema-management/workspace/components/ReprocessingStatus';
import {
  ActionsCell, ConfidenceCell, CreatedCell, DocumentGridContext, ExportCell, NameCell, SchemaCell, SelectAllHeader, SelectCell, SourceCell, StatusCell, TypeCell, UpdatedCell,
  type DocumentGridActions,
} from './documentGridCells';
import { sourceLabel } from './documentSources';
// HIDDEN (Integration module not complete): export UI is commented out, not removed. Re-enable together with the Integration module.
import { EXPORT_STATUSES, EXPORT_STATUS_PRESENTATION } from '@/features/review-workspace/fieldReview/exportStatus';
import { EXPORTS_ENABLED, showsExportStatus } from '@/features/review-workspace/fieldReview/exportsFlag';
import { ExportDrawer } from '@/features/review-workspace/fieldReview/ExportDrawer';
import { normalizeRepositoryStatus } from '@/modules/document-repository/documentRepository.inbox.service';
import { consumeQueuedRepositoryFocusDocumentId } from '@/services/uploadIntent.service';
import { buildDocumentWorkspaceRoute } from '@/modules/document-repository/routes';
import { approvalOf, type ApprovalFilter } from '@/modules/document-repository/types';
import { useDocumentRepositoryInboxQuery } from '@/modules/document-repository/documentRepository.queries';
import { REPOSITORY_EMPTY_FILTERED_MESSAGE, REPOSITORY_EMPTY_MESSAGES, REPOSITORY_STATUS_LABELS } from '@/modules/document-repository/types';
import type { RepositoryActiveStatus, RepositoryBusinessStatus, RepositoryInboxDocument, RepositoryInboxViewModel, RepositorySortKey } from '@/modules/document-repository/types';
import { useStableRows } from './useStableRows';
import {
  ButtonComponent,
  ColumnDirective,
  ColumnsDirective,
  DropDownListComponent,
  GridComponent,
  Inject,
  Resize,
  SkeletonComponent,
  TextBoxComponent,
} from '@/modules/document-repository/components/syncfusion';
import { ReprocessDialog, describeReprocessResult } from '@/features/documents/reprocess/ReprocessDialog';
import { DeleteDocumentsDialog, canDeleteStatus, describeDeleteResult } from '@/features/documents/delete/DeleteDocumentsDialog';
import { notifyReprocessingChanged } from '@/features/schema-management/workspace/components/ReprocessingStatus';
import { useQueryClient } from '@tanstack/react-query';

const defaultPageSize = DEFAULT_PAGE_SIZE;
const searchDebounceMs = 300;

const statusFilters: Array<{ label: string; value: 'All' | RepositoryActiveStatus }> = [
  { label: 'All Documents', value: 'All' },
  { label: 'Processing', value: 'Processing' },
  { label: 'Review Required', value: 'ReviewRequired' },
  { label: 'In Review', value: 'InReview' },
  { label: 'Completed', value: 'Completed' },
  { label: 'Rejected', value: 'Rejected' },
  { label: 'Failed', value: 'Failed' },
];

// HIDDEN until S-009A Export Runtime / Deliveries ship: the Export status filter is not rendered (code kept for reuse).
const EXPORT_FILTER_VISIBLE = false;
const exportFilters = [{ label: 'All Export Statuses', value: 'All' }, ...EXPORT_STATUSES.map((value) => ({ label: EXPORT_STATUS_PRESENTATION[value].label, value }))];

const approvalFilters: Array<{ label: string; value: ApprovalFilter }> = [
  { label: 'All', value: 'all' },
  { label: 'Auto-approved', value: 'auto' },
  { label: 'Reviewed', value: 'reviewed' },
];
type FilterChoice = { value: string; text: string };

/** "All …" first, then the loaded values; the selected value is kept even when no loaded document has it (e.g. an old link). */
function filterChoices(allLabel: string, values: string[] | undefined, selected: string, label: (value: string) => string = (value) => value): FilterChoice[] {
  const set = new Set(values ?? []);
  if (selected !== 'All') set.add(selected);
  return [{ value: 'All', text: allLabel }, ...[...set].map((value) => ({ value, text: label(value) }))];
}

function formatCount(value: number | undefined) {
  return (value ?? 0).toLocaleString();
}

function downloadCsv(filename: string, rows: RepositoryInboxDocument[]) {
  const header = ['Document Id', 'Document', 'Type', 'Schema', 'Status', 'Progress', 'Source', 'Received'];
  const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const csv = [
    header.map(escape).join(','),
    ...rows.map((row) => [
      row.documentId,
      row.displayFileName,
      row.documentType,
      row.schemaName,
      REPOSITORY_STATUS_LABELS[row.repositoryStatus],
      `${row.progress}%`,
      row.source,
      row.receivedAt,
    ].map(escape).join(',')),
  ].join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timeout);
  }, [delayMs, value]);

  return debounced;
}

function buildFallback(page: number, pageSize: number): RepositoryInboxViewModel {
  return {
    items: [] as RepositoryInboxDocument[],
    totalItems: 0,
    page,
    pageSize,
    pageCount: 1,
    metrics: {
      totalDocuments: 0,
      processingDocuments: 0,
      needsReviewDocuments: 0,
      inReviewDocuments: 0,
      rejectedDocuments: 0,
      completedDocuments: 0,
      failedDocuments: 0,
      averageConfidence: 0,
    },
  };
}

function RepositorySkeleton() {
  return (
    <AppPage>
      <AppGrid>
        <section className="repository-inbox">
          <header className="repository-inbox__header">
            <div className="repository-inbox__heading-block">
              <SkeletonComponent width="96px" height="18px" />
              <SkeletonComponent width="170px" height="30px" />
              <SkeletonComponent width="460px" height="18px" />
            </div>
            <div className="repository-inbox__header-actions">
              <SkeletonComponent width="124px" height="44px" />
              <SkeletonComponent width="88px" height="44px" />
            </div>
          </header>

          <div className="repository-inbox__filters-row">
            <div className="repository-filters__group" aria-hidden="true">
              {Array.from({ length: 4 }).map((_, index) => (
                <SkeletonComponent key={index} width={index === 0 ? '64px' : '116px'} height="38px" />
              ))}
            </div>
            <SkeletonComponent width="280px" height="42px" />
          </div>

          <AppCard>
            <div className="repository-grid-shell">
              <div className="repository-grid-shell__skeleton">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="repository-grid-shell__skeleton-row">
                    <SkeletonComponent width="18px" height="18px" />
                    <SkeletonComponent width="32%" height="16px" />
                    <SkeletonComponent width="14%" height="16px" />
                    <SkeletonComponent width="20%" height="16px" />
                    <SkeletonComponent width="14%" height="16px" />
                    <SkeletonComponent width="16%" height="16px" />
                    <SkeletonComponent width="12%" height="16px" />
                    <SkeletonComponent width="12%" height="16px" />
                  </div>
                ))}
              </div>
            </div>
          </AppCard>
        </section>
      </AppGrid>
    </AppPage>
  );
}

/** Width of the select-for-delete column; taken from the Name column so the plan still totals 100%. */
const SELECT_COLUMN_PERCENT = 3;

export function DocumentInboxPageV2() {
  const navigate = useNavigate();
  const canUpload = useHasPermission('Documents.Upload');
  // Each row offers one action: Reprocess (in review, processing failed) or Retry Export (export failed).
  const canClassify = useHasPermission('Documents.Classify');
  const [reprocessNotice, setReprocessNotice] = useState<string | null>(null);
  const [reprocessId, setReprocessId] = useState<string | null>(null);
  // Delete (Documents.Upload: admins and uploaders). Selection is per page and cleared when the list changes.
  const canDelete = canUpload;
  const [deleteTargets, setDeleteTargets] = useState<Array<{ documentId: string; fileName: string }> | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const queryClient = useQueryClient();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const searchInput = params.get('q') ?? '';
  const [searchText, setSearchText] = useState(params.get('q') ?? '');
  // Drain the post-upload focus hint so it cannot leak into a later visit; the new document is
  // already the first row (newest first) and is rendered like every other row.
  useState(() => consumeQueuedRepositoryFocusDocumentId());
  const rawStatus = params.get('status');
  const status: 'All' | RepositoryBusinessStatus = rawStatus && rawStatus !== 'All' ? normalizeRepositoryStatus(rawStatus) : 'All';
  const documentType = params.get('type') ?? 'All';
  const schemaName = params.get('schema') ?? 'All';
  const source = params.get('source') ?? 'All';
  // The Filters panel starts open when a link already carries a Type, Schema or Source filter, so the filter is visible.
  const [filtersOpen, setFiltersOpen] = useState(documentType !== 'All' || schemaName !== 'All' || source !== 'All');
  // HIDDEN (Integration module not complete): a stale ?export= URL must not filter an invisible control.
  const exportStatus = EXPORT_FILTER_VISIBLE ? (params.get('export') ?? 'All') : 'All';
  // Approved by: only meaningful where completed documents are listed (All Documents and Completed).
  const showApproval = status === 'All' || status === 'Completed';
  const rawApproval = params.get('approval');
  const approval: ApprovalFilter = showApproval && (rawApproval === 'auto' || rawApproval === 'reviewed') ? rawApproval : 'all';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pageSize = (PAGE_SIZE_OPTIONS as readonly number[]).includes(Number(params.get('pageSize'))) ? Number(params.get('pageSize')) : defaultPageSize;
  const sortBy: RepositorySortKey = 'receivedAtDesc';

  const updateParams = (changes: Record<string, string | undefined>, resetPage = true) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(changes).forEach(([key, value]) => {
        if (value && value !== 'All' && !(key === 'page' && value === '1')) next.set(key, value); else next.delete(key);
      });
      if (resetPage && !('page' in changes)) next.delete('page');
      return next;
    }, { replace: true });
  };
  const setStatus = (value: 'All' | RepositoryBusinessStatus) => updateParams({ status: value });
  const setPage = (updater: number | ((current: number) => number)) => updateParams({ page: String(typeof updater === 'function' ? updater(page) : updater) }, false);

  const debouncedSearch = useDebouncedValue(searchInput, searchDebounceMs);

  useEffect(() => {
    // A debounced value older than the current input (e.g. before the clear icon) must not be written back.
    if (debouncedSearch !== searchInput) return;
    setSearchText(debouncedSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const repositoryQuery = useDocumentRepositoryInboxQuery({
    page,
    pageSize,
    searchText,
    status,
    sortBy,
    source,
    documentType,
    schemaName,
    exportStatus: 'All',
    confidenceBand: 'All',
    assignedReviewer: 'All',
    approval,
  });

  const repository = repositoryQuery.data ?? buildFallback(page, pageSize);
  // Tablet and mobile: the status tabs stay in a row and the ones that do not fit move into a "..." menu at the right.
  // Desktop keeps all tabs in the row.
  const tabsWrapRef = useRef<HTMLDivElement>(null);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 1024px)').matches);
  // The values of the tabs shown in the row on tablet and mobile; null means every tab is shown.
  const [visibleValues, setVisibleValues] = useState<string[] | null>(null);
  const statusCount = (value: 'All' | RepositoryActiveStatus) => (value === 'All'
    ? repository.metrics.totalDocuments
    : value === 'Processing'
      ? repository.metrics.processingDocuments
      : value === 'ReviewRequired'
        ? repository.metrics.needsReviewDocuments
        : value === 'InReview'
          ? repository.metrics.inReviewDocuments
          : value === 'Completed'
            ? repository.metrics.completedDocuments
            : value === 'Rejected'
              ? repository.metrics.rejectedDocuments
              : repository.metrics.failedDocuments);
  const tabCountsKey = statusFilters.map((option) => statusCount(option.value)).join(',');
  const moreOptions = compact && visibleValues ? statusFilters.filter((option) => !visibleValues.includes(option.value)) : [];

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia('(max-width: 1024px)');
    const onChange = () => setCompact(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Decide which tabs are shown in the row. Tabs that are not shown stay in the DOM (hidden, so they can still be
  // measured). When the chosen status is one that does not fit, it takes the last slot in the row and the tab it
  // displaces moves into the "..." menu, so the row always shows the current status.
  useLayoutEffect(() => {
    const wrap = tabsWrapRef.current;
    if (!compact || !wrap) {
      setVisibleValues(null);
      setStatusMenuOpen(false);
      return undefined;
    }
    const measure = () => {
      const tabs = Array.from(wrap.querySelectorAll<HTMLElement>('[data-status-tab]'));
      const entries = tabs.map((tab) => ({ value: tab.dataset.statusTab ?? '', width: tab.offsetWidth + 4 }));
      const apply = (next: string[] | null) => setVisibleValues((prev) => (
        prev === next || (prev && next && prev.join('|') === next.join('|')) ? prev : next
      ));
      if (entries.reduce((sum, entry) => sum + entry.width, 0) <= wrap.clientWidth) {
        apply(null);
        return;
      }
      const room = wrap.clientWidth - 48; // keeps room for the "..." button
      let used = 0;
      let fit = 0;
      for (const entry of entries) {
        if (used + entry.width > room) break;
        used += entry.width;
        fit += 1;
      }
      fit = Math.max(1, fit);
      const activeIndex = entries.findIndex((entry) => entry.value === status);
      if (activeIndex < fit) {
        apply(entries.slice(0, fit).map((entry) => entry.value));
        return;
      }
      const activeWidth = entries[activeIndex].width;
      const widthOf = (count: number) => entries.slice(0, count).reduce((sum, entry) => sum + entry.width, 0);
      let keep = fit - 1;
      while (keep > 0 && widthOf(keep) + activeWidth > room) keep -= 1;
      apply([...entries.slice(0, keep).map((entry) => entry.value), entries[activeIndex].value]);
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(wrap);
    return () => observer?.disconnect();
  }, [compact, tabCountsKey, status]);

  // The "..." menu closes on an outside click or Escape.
  useEffect(() => {
    if (!statusMenuOpen) return undefined;
    const onDown = (event: MouseEvent) => {
      if (!tabsWrapRef.current?.contains(event.target as Node)) setStatusMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setStatusMenuOpen(false);
        tabsWrapRef.current?.querySelector<HTMLElement>('.repository-tabs__more')?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [statusMenuOpen]);
  // Everyone who sees a document sees its export status; the export itself and Retry need their own permissions.
  const canOpenExport = useHasPermission('Review.Read');
  const canRetryExports = useHasPermission('Review.Manage');
  const [openExportId, setOpenExportId] = useState<string | null>(null);
  // Documents a schema change sent back for processing show "Reprocessing" until they have a fresh review.
  const reprocessing = useReprocessingDocuments();
  const reprocessingReasons = useMemo(() => new Map(reprocessing.map((d) => [d.documentId, d.reason ?? null])), [reprocessing]);
  // A document starting or finishing a reprocess changes its status too: reload the list so both agree.
  const reprocessingKey = reprocessing.map((d) => d.documentId).sort().join(',');
  const lastReprocessingKey = useRef(reprocessingKey);
  useEffect(() => {
    if (lastReprocessingKey.current === reprocessingKey) return;
    lastReprocessingKey.current = reprocessingKey;
    void repositoryQuery.refetch();
  }, [reprocessingKey, repositoryQuery]);
  const itemsWithExport = useMemo(
    () => repository.items.map((row) => ({
      ...row,
      exportStatus: showsExportStatus(row.repositoryStatus) ? row.export?.status ?? 'NotExported' : null,
      reprocessing: reprocessingReasons.has(row.documentId ?? ''),
      reprocessingReason: reprocessingReasons.get(row.documentId ?? '') ?? null,
    })),
    [repository.items, reprocessingReasons],
  );
  const exportFiltered = exportStatus === 'All' ? itemsWithExport : itemsWithExport.filter((row) => row.exportStatus === exportStatus);
  // Approved by counts the matching documents on every page. Without those counts only the loaded rows can be counted.
  const loadedKinds = exportFiltered.map(approvalOf).filter((kind) => kind !== null);
  const approvalCounts = repository.approvalCounts ?? {
    all: loadedKinds.length, auto: loadedKinds.filter((kind) => kind === 'auto').length, reviewed: loadedKinds.filter((kind) => kind === 'reviewed').length,
  };
  // Same rows as before unless something really changed, so background refreshes do not redraw the grid.
  const visibleItems = useStableRows(approval === 'all' ? exportFiltered : exportFiltered.filter((row) => approvalOf(row) === approval));
  // Rows that can be selected for delete: those still processing cannot be deleted.
  const selectableIds = visibleItems.filter((row) => row.documentId && canDeleteStatus(row.repositoryStatus)).map((row) => row.documentId!);
  const selectedRows = visibleItems.filter((row) => row.documentId && selectedIds.has(row.documentId) && canDeleteStatus(row.repositoryStatus));
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedIds.has(id));
  const visibleKey = visibleItems.map((row) => row.documentId).join(',');
  useEffect(() => {
    // Keep only selections still on screen (page, tab or filter changed).
    setSelectedIds((current) => {
      const next = new Set(Array.from(current).filter((id) => visibleKey.split(',').includes(id)));
      return next.size === current.size ? current : next;
    });
  }, [visibleKey]);
  const toggleSelected = (id: string, checked: boolean) => setSelectedIds((current) => {
    const next = new Set(current);
    if (checked) next.add(id); else next.delete(id);
    return next;
  });

  // What the grid cells need from this page. They read it themselves, so their template functions never change (see documentGridCells).
  const gridActions: DocumentGridActions = {
    canClassify, canRetryExports, selectedIds, allSelected, toggleSelected,
    selectAll: (checked) => setSelectedIds(checked ? new Set(selectableIds) : new Set()),
    openExport: canOpenExport ? setOpenExportId : undefined,
    reprocess: setReprocessId,
    notice: setReprocessNotice,
    exportRetried: () => { void queryClient.invalidateQueries({ queryKey: ['exports'] }); void repositoryQuery.refetch(); },
    remove: canDelete ? (documentId, fileName) => setDeleteTargets([{ documentId, fileName }]) : undefined,
  };

  const filterOptions = 'filterOptions' in repository ? repository.filterOptions : undefined;
  const typeChoices = filterChoices('All types', filterOptions?.documentTypes, documentType);
  const schemaChoices = filterChoices('All schemas', filterOptions?.schemaNames, schemaName);
  const sourceChoices = filterChoices('All sources', filterOptions?.sources, source, sourceLabel);
  const filterCount = [documentType, schemaName, source].filter((value) => value !== 'All').length;

  const handleOpenDocument = (documentId?: string) => {
    if (!documentId) return;
    navigate(buildDocumentWorkspaceRoute(documentId), { state: { from: `${location.pathname}${location.search}` } });
  };

  const handleRecordClick = (args: unknown) => {
    const target = (args as { target?: HTMLElement })?.target;
    if (target && target.closest('input[type="checkbox"]')) {
      return;
    }
    // The export badge opens the export drawer, and the row action button does its own thing; neither opens the document.
    if (target && target.closest('.export-badge-button, .document-row-action')) {
      return;
    }

    const row = (args as { rowData?: RepositoryInboxDocument; data?: RepositoryInboxDocument }).rowData ?? (args as { rowData?: RepositoryInboxDocument; data?: RepositoryInboxDocument }).data;
    handleOpenDocument(row?.documentId);
  };

  if (repositoryQuery.isError) {
    return (
      <ErrorState
        title="Repository Unavailable"
        description={repositoryQuery.error instanceof Error ? repositoryQuery.error.message : 'Failed to load repository documents.'}
        onRetry={() => { void repositoryQuery.refetch(); }}
      />
    );
  }

  if (repositoryQuery.isPending && repository.items.length === 0) {
    return <RepositorySkeleton />;
  }

  return (
    <AppPage>
      <AppGrid>
        <section className="repository-inbox">
          <header className="repository-inbox__header">
            <div className="repository-inbox__heading-block">
              <h1>Documents</h1>
              <p className="muted">Investigate documents, extraction results and history. Review actions happen in the Review module.</p>
            </div>
            <div className="repository-inbox__header-actions">
              <ButtonComponent
                type="button"
                cssClass="e-secondary repository-inbox__action-button"
                onClick={() => downloadCsv('document-repository.csv', repository.matchingItems ?? visibleItems)}
              >
                Export List
              </ButtonComponent>
              {canUpload ? (
                <ButtonComponent
                  type="button"
                  cssClass="e-primary repository-inbox__action-button"
                  onClick={() => navigate(AppRoutes.documentsUpload)}
                >
                  Upload
                </ButtonComponent>
              ) : null}
            </div>
          </header>

          <div className="repository-tabs" ref={tabsWrapRef}>
          <div id="repository-status-tabs" className="repository-kpis repository-kpis--tabs" role="group" aria-label="Document status summary">
            {statusFilters.map((option) => {
              const active = status === option.value;
              const count = option.value === 'All'
                ? repository.metrics.totalDocuments
                : option.value === 'Processing'
                  ? repository.metrics.processingDocuments
                  : option.value === 'ReviewRequired'
                    ? repository.metrics.needsReviewDocuments
                    : option.value === 'InReview'
                      ? repository.metrics.inReviewDocuments
                      : option.value === 'Completed'
                        ? repository.metrics.completedDocuments
                        : option.value === 'Rejected'
                          ? repository.metrics.rejectedDocuments
                          : repository.metrics.failedDocuments;

              return (
                <button
                  key={option.value}
                  type="button"
                  data-status-tab={option.value}
                  className={`repository-kpi${active ? ' repository-kpi--active' : ''}${compact && visibleValues !== null && !visibleValues.includes(option.value) ? ' repository-kpi--overflow' : ''}`}
                  aria-pressed={active}
                  aria-label={`${option.label}: ${formatCount(count)}`}
                  onClick={() => {
                    setStatus(option.value);
                    setStatusMenuOpen(false);
                  }}
                >
                  <span className="repository-kpi__count">{formatCount(count)}</span>
                  <span className="repository-kpi__label">{option.label}</span>
                </button>
              );
            })}
          </div>
          {moreOptions.length > 0 ? (
            <div className="repository-tabs__more-wrap">
              <button
                type="button"
                className="repository-tabs__more"
                aria-label="More statuses"
                aria-haspopup="true"
                aria-expanded={statusMenuOpen}
                onClick={() => setStatusMenuOpen((open) => !open)}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                  <circle cx="5" cy="12" r="1.8" />
                  <circle cx="12" cy="12" r="1.8" />
                  <circle cx="19" cy="12" r="1.8" />
                </svg>
              </button>
              {statusMenuOpen ? (
                <div className="repository-tabs__menu" role="group" aria-label="More statuses">
                  {moreOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="repository-tabs__item"
                      aria-pressed={status === option.value}
                      aria-label={`${option.label}: ${formatCount(statusCount(option.value))}`}
                      onClick={() => {
                        setStatus(option.value);
                        setStatusMenuOpen(false);
                      }}
                    >
                      <span>{option.label}</span>
                      <span className="repository-tabs__count">{formatCount(statusCount(option.value))}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          </div>

          {EXPORT_FILTER_VISIBLE && (
          <div className="repository-inbox__filters" role="group" aria-label="Export filter">
            <label htmlFor="repository-export-filter">Export Status</label>
            <DropDownListComponent
              id="repository-export-filter"
              dataSource={exportFilters.map((option) => ({ ...option }))}
              fields={{ text: 'label', value: 'value' }}
              value={exportFilters.some((option) => option.value === exportStatus) ? exportStatus : 'All'}
              change={(args: { value?: unknown }) => updateParams({ export: String(args.value ?? 'All') })}
            />
          </div>
          )}

          <div className="repository-inbox__search-row">
            <div className="repository-inbox__search-box">
              <TextBoxComponent
                placeholder="Search by name, type, schema or ID"
                value={searchInput}
                showClearButton
                htmlAttributes={{ 'aria-label': 'Search documents', type: 'search' }}
                input={(args: { value?: string | null }) => {
                  const value = args.value ?? '';
                  updateParams({ q: value });
                  if (value === '') setSearchText('');
                }}
                change={(args: { value?: string | null }) => {
                  const value = args.value ?? '';
                  if (value !== searchInput) updateParams({ q: value });
                  if (value === '') setSearchText('');
                }}
              />
            </div>
            <ButtonComponent
              type="button"
              cssClass={`e-secondary repository-inbox__filters-toggle${filtersOpen ? ' e-active' : ''}`}
              aria-expanded={filtersOpen}
              aria-controls="repository-filters-panel"
              onClick={() => setFiltersOpen((open) => !open)}
            >
              {filterCount > 0 ? `Filters (${filterCount})` : 'Filters'}
            </ButtonComponent>
          </div>

          {filtersOpen ? (
            <div id="repository-filters-panel" className="repository-inbox__filters-panel" role="group" aria-label="Document filters">
              <label className="repository-inbox__filter">
                <span>Type</span>
                <DropDownListComponent
                  cssClass="repository-inbox__dropdown"
                  dataSource={typeChoices}
                  fields={{ value: 'value', text: 'text' }}
                  value={documentType}
                  placeholder="Type"
                  htmlAttributes={{ 'aria-label': 'Type' }}
                  change={(args: { value?: string | null; isInteracted?: boolean }) => { if (args.isInteracted === false) return; updateParams({ type: String(args.value ?? 'All') }); }}
                />
              </label>
              <label className="repository-inbox__filter">
                <span>Schema</span>
                <DropDownListComponent
                  cssClass="repository-inbox__dropdown"
                  dataSource={schemaChoices}
                  fields={{ value: 'value', text: 'text' }}
                  value={schemaName}
                  placeholder="Schema"
                  htmlAttributes={{ 'aria-label': 'Schema' }}
                  change={(args: { value?: string | null; isInteracted?: boolean }) => { if (args.isInteracted === false) return; updateParams({ schema: String(args.value ?? 'All') }); }}
                />
              </label>
              <label className="repository-inbox__filter">
                <span>Source</span>
                <DropDownListComponent
                  cssClass="repository-inbox__dropdown"
                  dataSource={sourceChoices}
                  fields={{ value: 'value', text: 'text' }}
                  value={source}
                  placeholder="Source"
                  htmlAttributes={{ 'aria-label': 'Source' }}
                  change={(args: { value?: string | null; isInteracted?: boolean }) => { if (args.isInteracted === false) return; updateParams({ source: String(args.value ?? 'All') }); }}
                />
              </label>
              <ButtonComponent
                type="button"
                cssClass="e-flat repository-inbox__filters-clear"
                disabled={filterCount === 0}
                onClick={() => updateParams({ type: undefined, schema: undefined, source: undefined })}
              >
                Clear Filters
              </ButtonComponent>
            </div>
          ) : null}

          {showApproval ? (
            <div className="repository-inbox__approval" role="group" aria-label="Approved by">
              <span className="muted">Approved by</span>
              {approvalFilters.map((option) => (
                <ButtonComponent
                  key={option.value}
                  type="button"
                  cssClass={`e-small repository-inbox__approval-option${approval === option.value ? ' e-primary' : ''}`}
                  aria-pressed={approval === option.value}
                  aria-label={`Approved by ${option.label}: ${approvalCounts[option.value]}`}
                  onClick={() => updateParams({ approval: option.value === 'all' ? undefined : option.value })}
                >
                  {option.label} · {approvalCounts[option.value]}
                </ButtonComponent>
              ))}
            </div>
          ) : null}

          {canDelete && selectedRows.length > 0 ? (
            <div className="repository-inbox__statusline">
              <div className="repository-bulk-bar" role="toolbar" aria-label="Selected documents">
                <span className="repository-bulk-bar__count">{selectedRows.length} selected</span>
                <ButtonComponent type="button" cssClass="e-small e-outline repository-bulk-bar__delete" onClick={() => setDeleteTargets(selectedRows.map((r) => ({ documentId: r.documentId!, fileName: r.displayFileName ?? r.documentId! })))}>
                  Delete
                </ButtonComponent>
                <ButtonComponent type="button" cssClass="e-small e-flat" onClick={() => setSelectedIds(new Set())}>Clear Selection</ButtonComponent>
              </div>
            </div>
          ) : null}

          {reprocessNotice ? <p role="status" className="muted">{reprocessNotice}</p> : null}


          <AppCard>
            {/* The grid is never narrower than its column minimums (plus the select column), so header and rows stay the same width. */}
            <div className="repository-grid-shell" aria-label="Document repository grid" style={{ '--grid-min-width': `${REPOSITORY_GRID_MIN_WIDTH - (EXPORTS_ENABLED ? 0 : columnMinWidth('export')) + (canDelete ? 44 : 0) + 8}px` } as CSSProperties}>
              {visibleItems.length === 0 ? (
                (() => {
                  // Another active filter (search/type/schema/source) means the status-specific copy would be misleading.
                  const otherFilters = searchText.trim().length > 0 || documentType !== 'All' || schemaName !== 'All' || source !== 'All' || exportStatus !== 'All';
                  const message = otherFilters ? REPOSITORY_EMPTY_FILTERED_MESSAGE : REPOSITORY_EMPTY_MESSAGES[status];
                  return <EmptyState title={message.title} description={message.description} />;
                })()
              ) : (
                <DocumentGridContext.Provider value={gridActions}>
                <GridComponent id="document-repository-grid"
                  dataSource={visibleItems}
                  allowPaging={false}
                  allowSorting={false}
                  allowFiltering={false}
                  height="auto"
                  gridLines="Horizontal"
                  enableStickyHeader
                  recordClick={handleRecordClick}
                >
                  <ColumnsDirective>
                    {canDelete ? (
                      <ColumnDirective headerText="" width={`${SELECT_COLUMN_PERCENT}%`} minWidth={44} textAlign="Center" customAttributes={{ class: 'repository-select-cell' }}
                        headerTemplate={SelectAllHeader} template={SelectCell} />
                    ) : null}
                    <ColumnDirective field="displayFileName" headerText="Name" width={canDelete ? `${parseFloat(columnWidth('name', EXPORTS_ENABLED)) - SELECT_COLUMN_PERCENT}%` : columnWidth('name', EXPORTS_ENABLED)} minWidth={columnMinWidth('name')} textAlign={columnAlign('name', EXPORTS_ENABLED)} headerTextAlign={columnAlign('name', EXPORTS_ENABLED)} customAttributes={{ class: 'document-name-cell' }} template={NameCell} />
                    <ColumnDirective field="documentType" headerText="Type" customAttributes={{ 'data-label': 'Type' }} width={columnWidth('type', EXPORTS_ENABLED)} minWidth={columnMinWidth('type')} textAlign={columnAlign('type', EXPORTS_ENABLED)} headerTextAlign={columnAlign('type', EXPORTS_ENABLED)} template={TypeCell} />
                    <ColumnDirective field="schemaName" headerText="Schema" customAttributes={{ 'data-label': 'Schema' }} width={columnWidth('schema', EXPORTS_ENABLED)} minWidth={columnMinWidth('schema')} textAlign={columnAlign('schema', EXPORTS_ENABLED)} headerTextAlign={columnAlign('schema', EXPORTS_ENABLED)} template={SchemaCell} />
                    <ColumnDirective field="source" headerText="Source" customAttributes={{ 'data-label': 'Source' }} width={columnWidth('source', EXPORTS_ENABLED)} minWidth={columnMinWidth('source')} textAlign={columnAlign('source', EXPORTS_ENABLED)} headerTextAlign={columnAlign('source', EXPORTS_ENABLED)} template={SourceCell} />
                    <ColumnDirective
                      field="repositoryStatus"
                      headerText="Status"
                      customAttributes={{ 'data-label': 'Status' }}
                      width={columnWidth('status', EXPORTS_ENABLED)} minWidth={columnMinWidth('status')}
                      textAlign={columnAlign('status', EXPORTS_ENABLED)} headerTextAlign={columnAlign('status', EXPORTS_ENABLED)}
                      template={StatusCell}
                    />
                    {EXPORTS_ENABLED && (
                      <ColumnDirective field="exportStatus" headerText="Export" customAttributes={{ 'data-label': 'Export' }} width={columnWidth('export', true)} minWidth={columnMinWidth('export')} textAlign={columnAlign('export', true)} headerTextAlign={columnAlign('export', true)} template={ExportCell} />
                    )}
                    <ColumnDirective field="confidence" headerText="Classification" customAttributes={{ 'data-label': 'Classification' }} width={columnWidth('confidence', EXPORTS_ENABLED)} minWidth={columnMinWidth('confidence')} textAlign={columnAlign('confidence', EXPORTS_ENABLED)} headerTextAlign={columnAlign('confidence', EXPORTS_ENABLED)} template={ConfidenceCell} />
                    <ColumnDirective field="receivedAt" headerText="Created" customAttributes={{ 'data-label': 'Created' }} width={columnWidth('created', EXPORTS_ENABLED)} minWidth={columnMinWidth('created')} textAlign={columnAlign('created', EXPORTS_ENABLED)} headerTextAlign={columnAlign('created', EXPORTS_ENABLED)} template={CreatedCell} />
                    <ColumnDirective field="updatedAt" headerText="Updated" customAttributes={{ 'data-label': 'Updated' }} width={columnWidth('updated', EXPORTS_ENABLED)} minWidth={columnMinWidth('updated')} textAlign={columnAlign('updated', EXPORTS_ENABLED)} headerTextAlign={columnAlign('updated', EXPORTS_ENABLED)} template={UpdatedCell} />
                    <ColumnDirective headerText="Actions" customAttributes={{ class: 'repository-actions-cell' }} width={columnWidth('actions', EXPORTS_ENABLED)} minWidth={columnMinWidth('actions')} textAlign={columnAlign('actions', EXPORTS_ENABLED)} headerTextAlign={columnAlign('actions', EXPORTS_ENABLED)}
                      template={ActionsCell} />
                  </ColumnsDirective>
                  <Inject services={[Resize]} />
                </GridComponent>
                </DocumentGridContext.Provider>
              )}
            </div>
          </AppCard>

          <PaginationFooter
            isLoading={repositoryQuery.isPending}
            page={repository.page}
            pageCount={repository.pageCount}
            pageSize={pageSize}
            totalCount={repository.totalItems}
            itemCount={visibleItems.length}
            noun="documents"
            onPageChange={setPage}
            onPageSizeChange={(size) => updateParams({ pageSize: size === defaultPageSize ? undefined : String(size) })}
          />
        </section>
      </AppGrid>
          {EXPORTS_ENABLED && openExportId ? <ExportDrawer exportId={openExportId} onClose={() => { setOpenExportId(null); void repositoryQuery.refetch(); }} /> : null}
          {reprocessId ? (
            <ReprocessDialog
              documentIds={[reprocessId]}
              onClose={() => setReprocessId(null)}
              onDone={(result) => {
                setReprocessId(null);
                setReprocessNotice(describeReprocessResult(result));
                notifyReprocessingChanged();
                void repositoryQuery.refetch();
              }}
            />
          ) : null}
          {deleteTargets ? (
            <DeleteDocumentsDialog
              documents={deleteTargets}
              onClose={() => setDeleteTargets(null)}
              onDone={(result) => {
                setDeleteTargets(null);
                setSelectedIds(new Set());
                setReprocessNotice(describeDeleteResult(result));
                void repositoryQuery.refetch();
              }}
            />
          ) : null}

    </AppPage>
  );
}
