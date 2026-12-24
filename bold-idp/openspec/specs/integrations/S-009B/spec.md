# S-009B Client Export & Delivery Experience

Spec format: leaf-v3
Specification ID: S-009B
Domain: integrations
Repository: client

Module: integrations / export-delivery (client)
Status: PARTLY IMPLEMENTED (section 0 is what the client does; sections 1 to 12 are the original V1 design)
Version: 2.0
Depends on: S-009A (server export runtime), S-009 (destinations), S-004R (review)

Logical component names below are placeholders. Real paths are in section 0.

## 0. Current implementation (commit 6f0fd84)

| Concern | Path (under `src/`) |
|---|---|
| Flag `VITE_BOLD_IDP_EXPORTS_ENABLED` (on unless `false`) | `features/review-workspace/fieldReview/exportsFlag.ts` |
| Calls, latest status per document | `features/review-workspace/fieldReview/exportsApi.ts` |
| Queries, retry mutation | `features/review-workspace/fieldReview/useExportQueries.ts` |
| Badge, drawer | `features/review-workspace/fieldReview/` |
| Deliveries page | `modules/integrations/deliveries/DeliveriesPage.tsx` |

There is no `features/exports/` folder.

Statuses shown: Not Exported, Queued, Exporting, Exported, Export Failed. `Failed` and `FailedPermanent` read the same; there is no "Retrying" label. Only `FailedPermanent` can be retried (`canRetryExport`), so a badge can read "Export Failed" while Retry is refused because the server is still trying.

Documents list:
- Badges come from one `GET /exports?page=1&pageSize=100`, joined by document id; the newest entry per document wins. Documents outside the newest 100 exports show "Not Exported" (CG-15).
- The Export filter is hidden (`EXPORT_FILTER_VISIBLE` is false).
- Retry Export on a row requeues every permanently failed export of that document, the latest per destination.

Deliveries (`/integrations/deliveries`):
- Tiles come from `GET /exports/monitoring`, not `/exports/summary`, and are not filters.
- One filter, status. URL: `status`, `page`, `pageSize`. No search, destination, date or sort.
- The list polls every 30 s; the drawer every 10 s until the export is finished.

Retry is `POST /exports/{id}/retry` without a confirmation dialog.

Not built: the notice after approve (4.2), the retry dialog (4.5), "Needs attention" and the other toolbar filters (4.3), and the `exports.view`, `exports.retry` and `exports.payload.view` permissions. The client never checks these permissions, so Retry and the Payload tab show for everyone who can open the page. AC-UI-005, 006 and 015 are therefore not met; AC-UI-010 is met for paging and status only.

## 1. Scope
- Export status column on the Documents grid (Completed rows only).
- Integrations > Deliveries page (delivery queue).
- Export drawer: Summary, History, Attempts, Payload.
- Manual retry for failed exports.
- Non-blocking export notice after review approve.
- Export is automatic after review completes (S-009A). No "Export now" button in V1.
- Priority: REST first, Database (SQL Server, PostgreSQL) second, CSV third. UI is destination-agnostic (icon per type).

Out of scope: destination/mapping editing (S-009), connector health dashboard, bulk retry, multi-destination, tenant views, push updates (V1 polls).

## 2. Current UI (from screenshots)
- Documents: KPI tiles (All, Processing, Review Required, In Review, Completed, Rejected, Failed); "N active filters"; grid Name, Type, Schema, Version, Status, Confidence, Pages, Created, Updated; buttons "Export list" and "Upload". No actions column. "Approved by" counts and filters all matching documents, and "Export list" writes all matching documents, not only the current page.
- Review Queue: tiles (Needs Review, In Review, Completed, Rejected, My Work); grid Document, Type, Schema, Version, Confidence, Status, Updated, Actions ("Continue Review" split button).
- Nav: WORK (Home, Documents, Review), CONNECT (Integrations), OPERATE (Monitor, Analytics, Administration).
- Naming: the existing "Export list" button exports the filtered list (all pages) to a file. New feature uses "Export status" / "Delivery" wording.

## 3. Placement decisions
| Surface | Change |
|---|---|
| Documents grid | Add Export column after Status |
| Documents tiles | No change; optional Export filter beside the active-filters chip |
| Documents row actions | None added; click badge opens drawer; Retry is in drawer |
| Review Queue grid | No Export column. If the Completed tile lists Completed rows, show the same badge in that view only (confirm in Context Gate) |
| Review page | Non-blocking completion notice after approve |
| Integrations | Add Deliveries (tab or child route per existing Integrations pattern) |

## 4. UI design
### 4.1 Documents grid
- Only Completed rows show a badge; others show "-". Completed with no export job shows "Not exported" (not clickable).
- Badge uses existing status pill style, with icon and text (never color alone).
- Click badge opens Export drawer.
- The server sends each document's export status with the document (`export`), so it covers every export and every role that sees the document (work item 0001). Labels: Not Exported, Exporting (anything still being sent), Partly exported (some delivered, the rest failed or paused), Waiting (paused) (none delivered, at least one paused), Exported, Export Failed (all failed)
- With more than one destination the counts follow, for example "2 of 4 delivered, 1 paused". A failure that the status does not say is always shown in red ("1 failed")
- The badge opens the export (a failed one first) only with `Review.Read`. Retry Export needs `Review.Manage` and is offered only when a retry can work, not for a deleted destination
- The Documents grid never shows blank rows (work item 0001). Cause: every cell template was a new function on each render of the page, so the grid cleared and refilled all its cells each time, and rows it redrew in between stayed empty. Each template is now one fixed function (`documentGridCells.tsx`) that reads the page's state from a context; do not write a template inline. Known: other grids that still write templates inline can have the same fault; it was not seen there
- The document page shows the same status beside the document status
- Known issue: the Review queue page still joins the newest 100 exports by itself and can show an older failure as not exported
- Export filter: All, Not exported, Pending, Queued, Exporting, Exported, Retrying, Failed. Counts in "active filters"; "Showing x of y" stays consistent.
- "Export list" columns unchanged; adding Export status to its file output is not in V1.

### 4.2 Review completion notice
After the existing approve succeeds: "Review completed. Export to <Destination> queued. [View export status]".
- Toast or inline banner, aria-live polite, non-blocking.
- One export-status lookup; if no answer in 2s show "Export will start shortly". Lookup failure is silent. Review navigation unchanged.
- Hidden if flag off or no exports.view.

### 4.3 Deliveries page
- Route /integrations/deliveries, matching existing Integrations pattern and page styling.
- KPI tiles from GET /exports/summary, clickable as filters. Toolbar: status, destination, date range, document search, "Needs attention" (Failed + FailedPermanent), "Updated Ns ago" and refresh.
- Columns: Document, Destination (type icon + name), Status, Attempts (n/max), Last attempt, Failure, Created, Actions.
- Actions: "View details" primary with dropdown: Retry, Open document, Copy correlation ID (same style as Continue Review).
- Server paging/sorting/filtering (default createdOn desc); filters in URL; pager like Review Queue.
- Empty states: no destinations (guidance + link, not an error), no exports, no filter match. Error state with retry loading.

### 4.4 Export drawer (about 560px, full width on mobile)
Tabs: Summary, History, Attempts, Payload. Tabs load lazily.
- Summary: status, document link, destination (icon, name, host), mapping name/version, attempts, failure code/message, correlation ID with copy, created/updated.
- History: timeline, oldest first (ExportQueued, Started, Succeeded, Failed, MarkedPermanentFailure, ManualRetryRequested, ManualRetryStarted).
- Attempts: chronological table (#, Result, Code, Started, Duration, Reason); expandable masked request/response as plain text.
- Payload: read-only JSON, hash, copy, download; "Immutable snapshot, mapping v{n}". Hidden without exports.payload.view.
- Focus trapped, Esc closes, focus returns to trigger.

### 4.5 Retry dialog
"Retry export? <doc> -> <destination>. Last failure: <message>. Fix the destination, credentials or mapping before retrying. [Cancel] [Retry export]"

## 5. Behaviour rules
Single source `statusMap`:
| Status | Label | Tone | Retry |
|---|---|---|---|
| Pending | Pending | Neutral | no (In progress) |
| Queued | Queued | Info | no |
| Exporting | Exporting | Info, animated (respect prefers-reduced-motion) | no |
| Exported | Exported | Success | hidden |
| Failed, attempts < max | Retrying | Warning | yes |
| FailedPermanent, or Failed at max | Failed | Error | yes |
| Completed, no job | Not exported | Neutral | none |

- Terminal: Exported, FailedPermanent. Client never computes transitions.
- Retry needs exports.retry. POST /exports/{id}/retry; disable button while pending (no double submit); optimistic Queued then reconcile. 409: show server message and refetch. 403: "You don't have permission". Retry reuses the same job with a new attempt.
- Polling: 30s on Documents/Deliveries, 10s in drawer; only while tab visible and a non-terminal item exists; backoff on errors.
- Independence: export state never changes the document status pill. Completed + Failed is valid.

## 6. Contract (server, S-009A)
- GET /api/v1/exports?status[]&documentId&destinationId[]&from&to&q&page&pageSize&sort -> {items,total,page,pageSize}; items include attempts, maxAttempts, failureCode, lastAttemptOn, destinationType.
- Documents list embeds exportStatus and exportId. Fallback: GET /exports?documentIds=.
- GET /exports/summary; GET /exports/{id} (with payloadSnapshot, payloadHash, masked); GET /exports/{id}/history; GET /exports/{id}/attempts; POST /exports/{id}/retry; GET /documents/{id}/export-status (detail view only, not list rows).
- Errors {code,message}; 409 Exported/in progress; 403 permission.
- Permissions: exports.view, exports.retry, exports.payload.view.
- Destination type: Rest, Database, Csv; unknown gets fallback icon.
- Attempt bodies masked by server; client masks defensively.

## 7. Error mapping
MappingNotFound (link to Integrations); MappingValidationFailed; DestinationNotFound (link to Destinations); ConnectorFailure/DestinationUnavailable; AuthenticationFailure (update credentials); Timeout; PayloadGenerationFailed (contact support, show correlation ID); FailedPermanent (max attempts exceeded). Unknown: raw code + server message. Error panels include copyable correlation ID.

## 8. Implementation structure (logical)
features/exports/: types, api, hooks, statusMap, errorMap, permissions; components ExportStatusBadge, DestinationTypeIcon, ExportSummaryTiles, ExportDrawer (4 tabs), RetryExportDialog, ExportCompletionNotice; pages/integrations/DeliveriesPage.

Edits to existing code (additive only):
1. Documents grid: one column, one filter, one drawer mount.
2. Integrations navigation/routes: Deliveries.
3. Review page: mount ExportCompletionNotice after approve success.
4. Review Queue Completed view: reuse badge only if applicable.

Use existing Syncfusion Grid, Tabs, Dialog/Sidebar, Toast, Dropdowns and the project's data layer.

## 9. Flag, security, NFR
- Flag exports.enabled; when off the UI is identical to today.
- No changes to review state logic, status rendering or existing tests.
- Payloads rendered as text only; never logged or sent to analytics; secrets never shown.
- NFR: Deliveries first page under 2s (server paging); status change visible within 30s; Documents column adds at most one request per page; WCAG 2.2 AA; localisation-ready strings; works in existing themes.

## 10. Acceptance criteria
- AC-UI-001 Export column after Status for Completed rows only; others show "-".
- AC-UI-002 Flag off: Documents, Review, Review Queue render as before.
- AC-UI-003 Completed + Failed: Status pill stays "Completed".
- AC-UI-004 Needs Review / In Review rows have no Export column.
- AC-UI-005 Approve success shows non-blocking notice; lookup failure leaves review unchanged and shows nothing.
- AC-UI-006 Export filter counts in active filters; tiles and "Showing x of y" consistent.
- AC-UI-007 Exported: no Retry; 409 shows server message.
- AC-UI-008 Badge opens drawer; focus trapped; Esc closes; focus returns to badge.
- AC-UI-009 "Export list" keeps its columns and writes every document that matches the filters, on all pages.
- AC-UI-010 Deliveries lists exports with server paging/sorting/filters persisted in URL.
- AC-UI-011 Non-terminal export refreshes within 30s.
- AC-UI-012 Drawer History and Attempts are chronological.
- AC-UI-013 Double-click Retry sends one request.
- AC-UI-014 No destinations: setup guidance, not an error.
- AC-UI-015 Without exports.payload.view, Payload tab and bodies are not rendered.

## 11. Phased plan
| Phase | Deliverable | Verification |
|---|---|---|
| 0 | Context Gate: confirm grid structure, data layer, flag mechanism, Integrations pattern, Review Queue Completed tile behaviour | CONTEXT READY |
| 1 | Types, API, hooks, statusMap, errorMap, permissions, mocks | Unit tests |
| 2 | Badge and icon | Unit and a11y tests |
| 3 | Documents column, filter, polling | Component tests, Documents regression |
| 4 | Drawer | Component tests |
| 5 | Deliveries page and nav | Component tests |
| 6 | Retry dialog and mutation | Flow tests |
| 7 | Review completion notice | Review regression |
| 8 | e2e and a11y pass | Gates pass |

Guardrails: one task in flight; build against mocks (do not wait for S-009); record NOT RUN when something cannot run; on gate failure stop and ask the user; branch IDP-<ID>, commit "<ID>: <summary>", PR title Feature(<ID>):, PR body from .agent/pr-templates/.

## 12. Open items to confirm
1. Does the Review Queue Completed tile list Completed rows?
2. Is Integrations a single page or does it have sub-navigation (tab vs child route)?
3. Should "Export list" file include Export status (recommend no for V1)?
4. Is the "Retrying" label acceptable?
5. Server team confirmation of section 6 (G-1 to G-10 adopted as proposed).

# Implementation Log

| Task | Date | Change | Gates |
|---|---|---|---|
| SPEC-REVIEW | 2026-12-22 | Docs only: section 0 added from the code at 6f0fd84, unmet acceptance criteria named, log section added | Tests NOT RUN |
| Date | Task | Type | What changed |
|---|---|---|---|
| 2026-12-22 | 0001 | bugfix | The badge of a document with several destinations shows a failed or unfinished export before a successful one, and opens that export. |
| 2026-12-23 | 0001 | bugfix | "Approved by" counted and filtered only the current page, and "Export list" wrote only the current page. Both now cover all matching documents. |
