# S-011 Home, Monitor and Analytics

Spec format: leaf-v3
Specification ID: S-011
Domain: operate
Repository: client

Work item: IDP-0010 (task FEAT-0001)
Server counterpart: `bold-idp-server` `openspec/specs/monitoring-analytics/spec.md` (ST-011)
Depends on: S-010 (role-based access), S-004R (review), S-009 (upload and intake sources)

## 1. Scope
- Home (`/dashboard`): Schemas link, KPI cards, upload drop zone, pipeline right now, needs your attention, documents per day.
- Analytics (`/analytics`), four tabs: Insights (7 / 30 day range, 4 KPI cards, STP over time, most corrected fields, documents by source), Live health (per-schema health, 3 charts, 30 s refresh), Transactions (filters in the URL, event log, open for review), Errors (search, filters, CSV export).
- Monitor (`/monitor`) is no longer a page. It redirects to the matching Analytics tab and keeps the query (`/monitor` and `?tab=overview` go to `?tab=health`). The sidebar has no Monitor entry.
- Every number comes from the server (`/api/v1/analytics/*`, `/api/v1/monitor/*`, `/api/v1/documents`); nothing is mocked.

Out of scope: AI insights and recommendations, Cancel/Restart of transactions, executive and SLA metrics, push updates (pages poll).

## 2. Behaviour
### Home
- KPI cards: Documents today (vs yesterday), Straight-through rate (last 7 days, points this week), Waiting for review ("About N min of work"), Average time to complete (seconds faster or slower). Improvement in the success colour, decline in the error colour. Skeletons while loading; each card has its own error with Retry.
- Blocks render in this order: Schemas, KPIs, Upload, Pipeline, Attention, Documents per day. KPIs, pipeline and the document list load separately, so one failure does not hide the others.
- Drop zone: same validation and upload service as the Upload page; lists only the formats the Upload page accepts; Enter or Space opens the picker; refused files are named with the reason; success refreshes the page data.
- Pipeline: counts for Ingest, Extract, Classify, Validate, Review, Export, in that order. Review opens the Review queue; other stages open `/analytics?tab=transactions&stage=<stage>` when the user has `Analytics.Read`; otherwise the stages are not interactive. The Transactions stage filter has no Export option, so the Export link filters the list but shows no selected stage.
- Needs your attention: up to 10 review items (file name, type, source, received, confidence, Review button) and up to 10 failed items (file name, reason, View). "All clear." when empty. No Review buttons without review access.
- Documents per day: last 7 days by weekday, 0 for empty days. Roles with Analytics read use the server series; other roles count the same 7 days from the document list Home already loads.

### Analytics: Live health, Transactions, Errors (formerly Monitor)
- Live health: Schema, Type, Queue / throughput per hour, STP rate, Accuracy, Health ("Stuck, investigate" or "Healthy"). Row click opens Transactions for that schema. Throughput, Queue and Average duration (s) charts for the last 6 hours. Refreshes every 30 s and shows the last update time. Only `Process` rows open Transactions; `Classification` rows are text.
- Transactions: Transaction, ID, Schema, Stage, Status, Received, newest first, 25 per page with Previous and Next only (the total is not known: the page asks for one row more to see whether there is a next page), polled every 5 s. The period start is fixed when the filter is chosen. Schema, Stage, Status and Period filters live in the URL. Name opens the event log; "Open for review" when the item needs review and the role allows it. Empty: "No transactions match. Try a different filter."
- Errors: Date, Transaction ID, Event, Schema, Step, Description, newest first; search by ID or description; Event, Schema and Period filters; ID opens the event log. These filters are not in the URL; the period starts at 7 days and search waits 300 ms. Export to CSV downloads the filtered list (server-side escaping, 10,000 rows, notice when truncated).
### Monitor
- Overview by default: Schema, Type, Queue / throughput per hour, STP rate, Accuracy, Health ("Stuck, investigate" or "Healthy"). Row click opens Transactions for that schema. Throughput, Queue and Average duration (s) charts for the last 6 hours. Refreshes every 30 s and shows the last update time.
- Transactions: Transaction, ID, Schema, Stage, Status, Received, newest first, paged; every document is shown exactly once across the pages. Schema, Stage, Status and Period filters live in the URL. Name opens the event log; "Open for review" when the item needs review and the role allows it. Empty: "No transactions match. Try a different filter."
- Errors: Date, Transaction ID, Event, Schema, Step, Description, newest first; search by ID or description; Event, Schema and Period filters; ID opens the event log; Export to CSV downloads the filtered list (server-side escaping, 10,000 rows, notice when truncated).

### Analytics: Insights
- Range chips Last 7 days (default) and Last 30 days; changing the range reloads every card and chart.
- KPI cards: STP rate, Classifier accuracy, Field extraction accuracy, Documents without corrections. No data shows "—" with "No data in this period".
- STP is the same definition on every page, with the tooltip "Completed with no corrections".
- Charts: STP rate over time (%), Most corrected fields (top 5; error colour from 25%, warning 10-25%, accent below 10%), Documents by source (donut with legend). Empty data shows an empty state.

### Access
- Home opens for every role. A block the user may not see is not rendered (`DashboardBlock`). Blocks per role, from `dashboardSections.ts`; a user with several roles gets the sum:

| Block | Shown to |
|---|---|
| Schemas | `Schema.Read` |
| KPIs | Tenant Administrator, Document Processor, Processing Supervisor (role names) |
| Upload | Tenant Administrator, Document Processor (role names) |
| Pipeline | the KPI roles, or `Schema.Read` |
| Needs your attention | `Review.Read` |
| Documents per day | Tenant Administrator, Processing Supervisor (role names) |

- KPIs, Upload and Documents per day test role names, not permissions. This is the one exception to S-MR C-1 and must be extended when a role is added.
- Analytics and `/monitor` need `Analytics.Read`. A menu entry without access is hidden; a direct address shows the access-denied page.
- The decision of 2026-11-30 (cards greyed out, Monitor open for Document Processor) is no longer what the code does. The comment above `DashboardPage` still describes it.

## 3. Contract
`GET /api/v1/analytics/summary|timeseries|corrections|sources`, `GET /api/v1/monitor/pipeline|overview|errors` (and `format=csv`), `GET /api/v1/documents?stage&schema&status&from&to`, `GET /api/v1/documents/{id}/history`, `POST /api/v1/documents/upload`. `analytics/summary` and `monitor/pipeline` need sign-in only (Home shows them to every role, decision with the user); the other endpoints need `Analytics.Read` (403). Tenant isolation is enforced on the server. Failed list items carry an optional `failureReason`.

## 4. Implementation
- Services: `src/services/analytics.service.ts`, `src/services/monitor.service.ts` (CSV download keeps `X-Truncated`); hooks in `src/modules/monitoring/useMonitoringQueries.ts` (Monitor overview and 6-hour charts refetch every 30 s); shared display rules in `src/modules/monitoring/format.ts` and cards in `src/modules/monitoring/components/MetricCards.tsx`.
- Home: `src/modules/dashboard/pages/DashboardPage.tsx` with `HomeKpis`, `UploadDropZone`, `PipelineTracker`, `AttentionList`, `DocumentsPerDayChart`.
- Analytics: `src/modules/analytics/pages/AnalyticsPage.tsx` holds the tabs and the URL state (`tab`, `range`, `schema`, `stage`, `status`, `period`, `page`; defaults are left out of the URL). It mounts `OverviewTab`, `TransactionsTab`, `ErrorsTab` and `EventLogDialog` from `src/modules/monitor/components/` (`EventLogDialog` uses the React portal `ModalShell`, not Syncfusion Dialog).
- `src/modules/monitor/pages/MonitorPage.tsx` is only the redirect.
- `src/modules/dashboard/pipelineStages.ts` is an older client-side stage count used only by its test.
- Charts use the existing `src/shared/reference/ReferenceVisuals.tsx` SVG charts (the reference design's own charts; Syncfusion Charts is not a dependency of this client). `LineChart` now handles flat series.
- Removed: `MonitorPreview.tsx`, `AnalyticsPreview.tsx` (mock layouts) and the under-development test for these two pages.

# Implementation Log
| Task | Scope | Notes |
|---|---|---|
| FEAT-0001 (IDP-0010) | Home, Monitor and Analytics from real server data; Monitor access without Document Processor | Tests: services, format rules, Home (KPIs, deltas, "—", per-card retry, drop zone, stage links by role, attention list), Monitor (tabs, URL filters, 30 s refresh, event log, Open for review, CSV and truncation), Analytics (range switch, colours, empty states), role access. `harness.py gate run --lane inner` PASS (tests 1036). `tsc -b` and `npm run build` pass. ESLint NOT RUN (no eslint binary in node_modules). End-to-end: server on PostgreSQL with two tenants and two roles (Tenant Administrator, Document Processor); values, 403s, 422 and tenant isolation checked over HTTP; no browser available in the sandbox for a visual check. |
| T-273473 | 2026-11-30 | Merged with the role-based enable/disable model: Home cards greyed out by role, Monitor open for Document Processor. |
| BUG-0002 | UploadPage (`src/modules/upload/pages/UploadPage.tsx`, `src/styles/global.css`) | Removed unused Document Information section (Document Type and Notes fields) from Upload Documents page; added regression test in `src/modules/upload/pages/UploadPage.test.tsx`. `npm run test:run -- src/modules/upload/pages/UploadPage.test.tsx` (6 passed), `npm run type-check`, and `npm run lint` (0 errors) passed. |
| TASK-0013 (IDP-0013) | Analytics Live health tab: the existing health table (`OverviewTab.tsx`) now shows reviewed extraction accuracy and the schema health label per schema, no new section; `fetchSchemaHealth`, `useSchemaHealth`, refresh on live document updates | Per schema package: name, document type, prebuilt/custom, extraction accuracy, reviewed documents and a text+colour label (Healthy ≥80%, Needs Attention ≥50%, Unhealthy <50%, Insufficient Data <5 reviewed). Tests: `MonitorPage.test.tsx`, `monitoring.services.test.ts`. A Stuck schema still shows "Stuck, investigate"; Classification rows keep their old values. |
| TASK-0008 | Insights: Most corrected fields bars show correction counts; KPI tooltips for classifier and field accuracy | `AnalyticsPage.test.tsx` covers count labels and tooltips. Server side: classifier accuracy counts unclassified/rejected documents (see ST-011). |
| BUG-0026 (IDP-0026) | Monitor > Transactions Stage filter and Stage column (`src/modules/monitor/components/TransactionsTab.tsx`) | The Stage dropdown offers Export, in pipeline order; with Export selected the rows are labelled `Export` (the server returns only successfully exported documents). Tests: `TransactionsTab.test.tsx` (options, Export label, existing stage labels), `MonitorPage.test.tsx` (`stage=Export` selects Export and queries `stage: 'Export'`). Server side: `GET /documents?stage=Export` uses the same Export rule as the Home count (see ST-011). |

| TASK-0018 (AB#572465) | Documents tab (`DocumentInboxPageV2.tsx`) and Analytics sources legend (`ReferenceVisuals.tsx`) | Removed the "N active filters" badge (it counted the status tab) and the duplicate top "Showing X of Y documents" count; the bottom pagination count stays. Documents by source legend is now a grid (dot, label, right-aligned percentage) with no far-edge gap. Tests: `DocumentRepositoryPage.test.tsx`, `AnalyticsPage.test.tsx` (failed before the fix, pass after). Harness inner lane: `00-install` to `07-harness-verify`, `10-npm-audit`, `11-secret-scan` PASS; `04-tests` 1473 passed. Fixed along the way: duplicate `failureReason` in `documents/models`; `revealPageBox` moved to `review-workspace/services/pageBoxReveal.ts` so protected `DocumentNavigationService.ts` is unchanged; the add-row test uses a required table (empty optional tables are hidden since 571485). Outer lane `08-docker-build` BLOCKED here (Docker daemon not running in the sandbox); `09-image-smoke` NOT RUN. |
| T-572584 (AB#572584) | Documents tab (`DocumentInboxPageV2.tsx`): leaving the page while documents are processing (Admin, Schema, any tab) crashed with "removeChild … not a child of this node" | The grid header "select all" `CheckBoxComponent` was the direct root of a Syncfusion header template. The CheckBox moves its own `<input>` into a wrapper it creates, so React could not remove it from the header cell on unmount. It is now wrapped in a React-owned `<span>`, like the row checkboxes and the SchemaCatalogGrid switch. Test: `DocumentInboxPageV2.navigation.test.tsx` (failed before the fix, passes after). The `pageSize=200` 400 on `/api/v1/reviews` is tracked separately. |
| SPEC-REVIEW | 2026-12-22 docs only | Aligned with the code at 6f0fd84: Monitor merged into Analytics tabs, Home blocks removed instead of greyed out, access by permission, pipeline order and links, URL state. No code change. Tests NOT RUN. |
| 0001 | Monitor > Transactions paging (`monitor.service.ts`) | Each page asked for one row more than the page size, so later pages started too late and skipped documents. The extra row that decides "Next" is asked for on its own (`monitor.service.test.ts`). |
| 0001 | Classification viewer, Manual override (`ClassificationViewerPage.tsx`) | Changing the type needs a reason, which is sent to the server; a refusal is shown on the page. Server rules: server spec `schema-selection`, requirement 12 (`ClassificationOverride.test.tsx`). |
