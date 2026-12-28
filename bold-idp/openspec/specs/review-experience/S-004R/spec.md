# S-004R Enterprise Review Experience — Client Specification

Spec format: leaf-v3
Specification ID: S-004R
Domain: review-experience
Repository: client
Status: IMPLEMENTED, with parts hidden or changed (see Current Implementation)
Planning status: work packages WP-CS004R-01 to 14 delivered

Derived, without behavior change, from the approved sources:
- `openspec/architecture/review-experience/S-004R-Enterprise-Review-Experience.md` (client behavior spec; server spec v2.0 wins on conflict)
- `openspec/architecture/review-experience/S-004R-Client-Architecture-Lock.md` (architecture lock)
- `.agent/plans/S-004R-{Feature-Decomposition,Backlog,Implementation-Plan}.md`

This leaf is the citable spec required by the Context Gate (`GATE SPEC: leaf-v3`). The architecture documents remain the full source of truth; this leaf cites, and does not replace, them.

---

# Current Implementation (read this first)

What the code does at commit 6f0fd84. Where an older section below differs, this section is right about the code. The older text is kept because it records requirements and decisions.

## Map

| Concern | Path (under `src/features/review-workspace/`) |
|---|---|
| Queue `/reviews/queue` | `pages/ReviewQueuePage.tsx` |
| Workspace `/reviews/:reviewId/workspace` | `pages/EnterpriseReviewWorkspacePage.tsx` (the file of the same name in `components/` is unused) |
| HTTP, endpoints | `api/reviewHttpClient.ts`, `api/reviewApi.ts` |
| Lock | `hooks/useReviewLock.ts`, `components/ReviewLockBanner.tsx` |
| Draft edits | `hooks/useReviewDraftEditor.ts` |
| Approve, reject | `hooks/useReviewOutcome.ts`, `hooks/approveAfterSave.ts`, `hooks/reviewCompletion.ts` |
| Field states, approval gate | `fieldReview/fieldReview.ts` |
| Data form, tables | `services/reviewFormModel.ts`, `components/ExtractionReviewPanel.tsx`, `StructuredReviewForm.tsx`, `TableReviewGrid.tsx` |
| Viewer, highlights | `components/DocumentViewerPanel.tsx`, `services/AnnotationMappingService.ts`, `services/DocumentViewerService.ts` |
| Assign | `hooks/useReviewAssignment.ts`, `assignment/`, `components/ReviewOutcomeDialogs.tsx` |
| Session state | `store/reviewSessionSlice.ts`, `store/reviewWorkspaceSelectionSlice.ts` |
| Permissions | `permissions/` |

Used only by tests or not at all: `status/` except `statusRegistry.ts`, `reconciliation/`, `dashboard/`, `audit/auditExport.ts`, `mappers/fieldIdentity.ts`, `components/ReviewStatsStrip.tsx`, `ExtractionFieldsGrid.tsx`, `ViewerErrorBoundary.tsx`, `WorkspaceSkeletons.tsx`, `SelectedFieldInspector.tsx`. `pages/ReviewWorkspacePage.tsx` is the legacy `/documents/:id/review` page (C-PROCESSING).

## Queue

- Tabs: Needs Review (default), In Review, All (both together), Assigned to me. There are no Completed or Rejected tabs; an old `?status=Approved` or `Rejected` link falls back to Needs Review. There is no search box.
- URL: `status`, `page`, `pageSize`, `sort` (`name`, `confidencePct`, `updatedAt`), `dir`. Selecting a tab clears the rest.
- Tab counts come from the queue endpoint itself (`pageSize=1`, `totalCount`); `/reviews/stats` is only a fallback. Refresh every 45 s, plus the shared heartbeat.
- Columns: Document, Type, Schema, Classification Confidence, Status, Assigned to, Updated, Actions. The Export column needs the Completed view, which no longer exists.
- Confidence is looked up in the Documents list (`useDocumentConfidenceIndex`), so both screens show one number; the queue's own value is the fallback.
- "New" marks reviews assigned to me and not yet opened in this browser.
- Main action: "Review", or "View" when the review is assigned to someone else and the user lacks `Review.Manage`. Menu: Open Document, View History, Assign or Reassign (`Review.Assign`), Release Review Lock (`Review.ForceUnlock`, locked rows).
- Assign reads the review's `rowVersion` first, because queue rows have none.
- The workspace gets the queue's URL in `state.fromQueue`, and returns there after an outcome.

## Lock session

1. When the workspace has loaded and the review is NeedsReview or InReview, the page calls `POST /reviews/{id}/lock` with `newSession: true`. The answer holds `sessionId`, `lockGeneration` and timings. The workspace is then refetched, because locking changes `rowVersion`.
2. `sessionStarted` must be dispatched before `lockAcquired`, or it resets the new lock. The page dispatches it during render for that reason. Keep the order.
3. Heartbeat every 30 s (`userActive` tells the server about activity). A failed heartbeat stops editing ("Connection lost"), retries after 5 s and resumes only when the server confirms the same session. 423 ends the session.
4. Idle for 15 min: "Are you still reviewing?"; only Continue Reviewing dismisses it. Idle for 20 min: the lock is released. The server can send other timings.
5. Release: leaving the page, `pagehide` (keepalive request), sign-out, inactivity. Unsaved edits are not saved by any of these.
6. Every open workspace, the owner's too, refetches every 5 s and on focus while the tab is visible. When the owner's refetch names another holder (or no holder any more) the page sends a heartbeat at once, and its 423 ends the session; the refetch alone never does, because it can be older than the lock. When the other lock is gone they are offered the hand-off for 30 s; the lock is never taken without a click. A tab whose session ended never takes the lock back on its own either; the reviewer uses Re-open.
7. The same user in a second tab gets "Continue here", which releases the first tab's lock and takes a new one.

Editing needs `isLockOwnedAndActive`: an owned lock and status `locked` or `editing`. Checking `locked` alone disables everything after the first keystroke.

423 reasons: `held-by-other`, `session-expired`, `session-replaced`, `released-by-admin`. After a take-over the server sends `session-replaced` whoever took the lock, so when `lockedBy` is another user the page treats it as `held-by-other`: "Document Under Review" with the holder's name, and Release Review Lock for `Review.ForceUnlock`.

## Editing and saving

- Field states: AutoAccepted, NeedsReview, Validated, Corrected. An unknown state counts as NeedsReview. A local edit counts as Corrected at once.
- A value filled by AI (`filledByAi`) shows an "AI" mark on its card or table cell. The mark stays after the reviewer confirms the value and goes when the value is changed. "Filled by AI" filters them; a line counts them and those still to confirm. "Validate all" skips them: one click on a row, or on a field, confirms them. The server refuses approval while one is unconfirmed.
- Validate confirms a value and is refused for an empty one. A validated field is read-only until Edit is chosen, unless it is empty.
- Typed values are kept in the hook (state and a ref); Redux holds only the dirty ids. After a remount an id without a value is not counted as unsaved.
- Save Draft: `POST /reviews/{id}/draft` with `modifiedFields`, `rowOperations`, `rowVersion`, `correlationId`, `sessionId`, `lockGeneration`. An edit sends a string (`""` clears); Validate sends `action: 'Validate'`. One save at a time.
- Tables: Add row and Delete row save immediately, together with all unsaved edits. Row numbers are kept after a delete, so the number shown is the position, not `rowIndex`.
- `rowVersion` always goes in the body; `If-Match` is never sent.
- Leaving with unsaved edits asks for sidebar links and Back to Review Queue, and uses the browser prompt for reload. The browser Back button is not covered.

## Approve and reject

- Approve is enabled when the lock is owned and no field is NeedsReview (`approvalGate`). It has no dialog: one click saves unsaved edits as a draft and approves with the `rowVersion` that save returned. If the save fails, no notice is shown (CG-03).
- `ApproveReviewDialog`, the "Rule Errors" and "Rule Warnings" cards and the override reason are commented out as "Phase 2". Rules still run: values are re-checked with `POST /reviews/{id}/validate` 400 ms after a value is committed, failing Error rules mark their fields and count in "fields to fix", but they do not disable Approve. A 422 shows the server's text at the top of the page. Warnings are not shown for fields. `Review.Override` has no effect.
- Reject opens a dialog with one required reason from a fixed list of eight. It has no comments box, so `notes` and `requiresReExtraction` are not sent. The server at the same commit requires `notes`, so reject fails with 400 (CG-28). Unsaved edits are not sent; the dialog offers Save Draft, and the reject then uses the new `rowVersion`.
- After either outcome: refresh `['reviewQueue']`, `['reviews']`, `['documents']`, `['repository']`, `['dashboard-summary']`, notify the document lists, and return to the queue with a 5 s notice.

| Status | Shown as |
|---|---|
| 403 | no permission; the page turns read-only |
| 409 | with `currentStatus`: "already <status>"; otherwise "changed elsewhere, refresh". The workspace is reloaded, because the server checks `rowVersion` before the lock and a take-over also arrives as 409 |
| 422 | field errors `fields[Name]`, else the first message, else `detail` |
| 423 | text by reason; the lock is dropped, edits stay visible |

## Assignment

`GET /reviews/reviewers` (needs `Review.Assign`) lists people with role and open review count. A failure leaves only the signed-in user. The server at the same commit has no such route, so that is what users get today (CG-30). Reassigning a review someone has open needs `Review.Manage` and a reason. `ReviewerLookupProvider` remains in the hook, but the dialog does not use it.

## Viewer

- The file is `viewer.documentUrl` with `/content` replaced by `/file`, resolved against the API base and fetched with the token.
- Every field with a location is an annotation; the selected one also gets a thicker box. Colours: red NeedsReview, blue Corrected, otherwise a colour derived from the field id; cells of one table share a colour.
- Locked annotations cannot be deleted until unlocked, which is why `removeSelectedOutlines` unlocks first.
- Coordinate units `points` and `normalized` are both placed.

# Overview

The Review module is the Human Validation Center. Reviewers work four queues (Needs Review, In Review, Approved, Rejected, plus My Reviews), open a review in a workspace that combines a Syncfusion PDF Viewer with an editable extracted-field list, and save a draft, approve or reject. The client consumes eleven endpoints. The server owns all workflow, locking, validation and audit rules; the client renders state, prevents obviously invalid actions, and always defers to server responses.

# Business Context

- Extraction is automatic but imperfect; low-confidence and required-but-missing fields require human validation before a document is accepted.
- Review is the human-in-the-loop gate between extraction and completion.
- Reviewer and Manager roles: Reviewers validate their assigned documents; Managers can assign, reassign and override.

# Goals

- Reviewers can find, open, validate, edit and complete reviews with full traceability.
- The review workspace reuses the existing PDF viewer experience additively; the viewer architecture is not redesigned.

# Non Goals

- Server workflow, state machine, locking rules, validation rules or audit contracts (server spec v2.0 owns them).
- Any change to the existing repository, upload or extraction experiences beyond the listed additive exceptions.
- Bulk operations, custom review flows, or new document types.

# Architecture Constraints

- **AC-1 (Lock D01–D09):** Reuse and additively extend `ReviewWorkspacePage`, `DocumentViewerPanel`, `ExtractionFieldsGrid`, `ViewerSynchronizationService`, `DocumentNavigationService`, `HighlightOverlayLayer`. Extensions are additive and optional; default behavior of each stays identical.
- **AC-2 (Lock D02/D03):** One viewer framework only: Syncfusion `PdfViewerComponent` as wrapped by `DocumentViewerPanel`. No second viewer, wrapper or iframe.
- **AC-3 (Lock D06):** `viewer.documentUrl` is the canonical, only document source in the Review Workspace.
- **AC-4 (Lock D07/D08):** Review code lives under `src/features/review-workspace/{api,mappers,queries,permissions,...}`. A review-specific HTTP helper is added beside `services/apiClient.requestJson`; `requestJson` is unchanged.
- **AC-5 (Lock D05):** `ReviewWorkbenchPage` and `review.validation.ts` are not used, imported or copied by review workflows. Required-field resolution is server-owned.
- **AC-6 (Lock D09):** Review UI state (lock, draft/dirty, notes, conflicts) is isolated in a new `reviewSession` slice; the existing `reviewWorkspaceSelection` slice is reused for selection only.
- **AC-7:** Server spec v2.0 wins over any client document on conflict.

# Client Requirements

## R1 Review Queue
- F1 (route and tabs changed, see Current Implementation) Queue route `/review/queue` with tabs (Needs Review, In Review, Approved, Rejected, My Reviews), grid columns `{id, name, reason, issues, confidencePct, status, updatedAt, assignee, isLocked}`, paging and filters; the existing `/review/queue` processing-monitor route is preserved unchanged.
- **Acceptance:** queue renders server DTOs (`ReviewQueueItem` mapping, confidence 0–1 → percent), paging follows the server pattern, legacy processing route untouched.

## R2 Read-Only Workspace
- F1 (built as `/reviews/:reviewId/workspace` with a new page) `/review/:reviewId` route reusing `ReviewWorkspacePage` with the server workspace DTO (header, reasons, fields, notes, lock, assignment, status); no lifecycle/classification/summary panels in review mode; `documentUrl` loads the PDF.
- **Acceptance:** legacy mode behavior identical when `reviewId` absent; review mode renders server data only.

## R3 Locking
- F1 Acquire/release lock with countdown banner, expiry, keepalive; `423 review-locked` and lock-loss handling per Lock Section 12.
- **Acceptance:** lock is server-authoritative; unload unlock is best-effort only; lock/unlock sends no `rowVersion`.

## R4 Draft Editing And Save
- F1 `ExtractionFieldsGrid` gains optional `editable`, `onValueChange`, dirty/Modified markers, row key by `fieldId`, error markers; defaults keep read-only legacy rendering.
- F1 Draft save sends `rowVersion` in body (no `If-Match`); new `rowVersion` returned in body and `ETag`; no auto-retry on 409.
- **Acceptance:** grid defaults identical; two quick saves serialized using the new `rowVersion`.

## R5 Approve / Reject
- F1 Approve blocked until all required fields are populated (server-enforced list); reject requires a reason; actions refresh workspace and update queue.
- F2 (0001) Schema choice: when the server sends `schemaChoice`, the page shows why the schema needs a person and the close schemas with their scores. With `mustPick`, Approve stays off until the reviewer picks one. Picking the current schema keeps the review. Picking another replaces it: the page asks first when there are unsaved edits, then returns to the queue, where the fresh review appears. Picking needs `Review.Work` and the lock. Server rule: ST-SCHSEL 9-11.
- **Acceptance:** approve/reject flows follow spec Sections 14 and 9.5; workspace refetched to obtain the new `rowVersion`.

## R6 Assignment (Phased)
- F1 Phase 1 (until the Reviewer Directory API exists): "Assign To Me" only, via the caller's `sub` guid; the reviewer picker is not available; reassignment to other reviewers disabled; UI clearly states the limitation. Phase 2 (after the API exists): assign, reassign, reviewer search, picker, filtering and validation fully supported.
- F1 Assignment is implemented behind a `ReviewerLookupProvider` abstraction so Phase 2 requires no redesign of the workspace, assignment dialog, assignment services or queue.
- **Acceptance:** `Review.Assign` gates the UI; 422 validation errors shown inline beside the selector.

## R7 Audit
- F1 Paged `GET /audit` with filters `page`, `pageSize`, `eventType`, `fieldId`; History tab renders a timeline from `ReviewAuditEntry`; client tolerant of unconfirmed paging field names (`S-004R-DEP-002`).
- **Acceptance:** audit read requires `Review.Audit.Read`; no write path from the client.

## R8 Statistics
- F1 `ReviewStatsResponse` (`byStatus`, `byReason`, average duration, oldest) surfaced on the queue page.
- **Acceptance:** stats render server values; no client-side derivation.

## R9 Permissions
- F1 (names in the code: `Review.Read`, `Review.Work` for lock, draft, approve and reject, `Review.Assign`, `Review.Manage`, `Review.ForceUnlock`, `Review.Audit.Read`, `Review.Override`) `Review.Read`, `Review.Edit`, `Review.Approve`, `Review.Reject`, `Review.Assign`, `Review.Manage`, `Review.Audit.Read`; `usePermissions` gates controls; insufficient permission hides or disables controls with the spec's messages.
- **Acceptance:** controls gated exactly per spec Section 6; no client-side role invention.

## R10 Error Handling, Concurrency, Validation
- F1 ProblemDetails mapped by `status` then `type` suffix (Section 17); 409 `state-conflict` shows the Reload/Cancel dialog; `rowVersion`/ETag handling per Lock Section 22; unknown enum values render as raw strings and never crash.
- **Acceptance:** error states per spec Section 17 and Lock Sections 12–13.

# Server Requirements (Client Assumptions Only)

- **SR-1** The eleven endpoints, DTOs, enum wire values, locking and audit contracts are as in S-004R server spec v2.0. The client assumes, not defines, them.
- **SR-2** Suggested (not contractual) Reviewer Directory API: `GET /api/v1/review/reviewers` returning User Id, Display Name, Email, Active Status (`S-004R-DEP-001`, non-blocking; Phase 2 only).
- **SR-3** Audit paging field names to be confirmed (`S-004R-DEP-002`, non-blocking; client parser is tolerant).
- **SR-4** `viewer.documentUrl` serves PDF bytes for authenticated GET (`S-004R-DEP-003`, non-blocking; client treats it as canonical per AC-3).

# R-ABBYY Structured Data Form (IDP-1003)
Follows ABBYY Vantage Manual Review on the S005R FR-7D.1 schema, using the workspace `structure` and the fields' `schemaPath`, `rowIndex` and `required` (server FR-7D.2).
- F1 With a structure, the Extraction panel shows only schema fields (server FR-7D.3), in schema order: simple fields as cards, multiple-items fields as value lists, groups as collapsible sections. A field that was not extracted is shown only when the schema marks it required ("Not extracted. This field is required."); a group with nothing to show is hidden. Fields that match no schema field are not shown, searched or counted. Search or a filter other than All Fields shows the flat list of schema fields, with the table and row of each table cell.
- F2 (replaced: tables are grids again, `TableReviewGrid`, with row status, Validate all, Add row and Delete row) Tables are not shown as grids: each table cell is a card in row order, labelled with its table and row ("Line Items · Row 2 · Amount"); a repeating group's members likewise ("Accounts · Item 2 · Account Number"). No column menu.
- F3 The document viewer highlights only the fields the pane shows.
- F4 Required fields and columns carry `*`. An empty required field, a rule error or a draft error marks the field red; a group's name turns red when anything inside it does (no "Has errors" text: a plain field shows none either).
- F5 (the list is hidden as Phase 2; the messages on fields remain) Rule errors from `validation.issues` are listed under the form; each entry selects and focuses its field. Each field also shows its rule messages.
- F6 "Next error" moves through format errors (fields still needing review) first and rule errors second, in form order, wrapping around, and focuses the field. Tab and Shift+Tab move between elements.
- Not included: drawing field regions, per-character confidence, changing the document type.
- **Acceptance:** `test/components/structuredReviewForm.test.tsx` passes and the existing review-workspace tests pass.

# R-Requirements IDP-1008 (best value, version pinning, schema matching)
- F1 (REQ-1) The server sends only a single-value field's best value; the pane shows nothing else for that field.
- F2 (REQ-2; the header no longer shows a version, `packageVersion` is loaded but unused) The header's Version shows the package version the review is pinned to (`packageVersion`), falling back to the schema version.
- F3 (REQ-3) A field renamed by schema matching shows "Document label: <label>" with a tooltip, when the label differs from the field's label.

# Dependencies

| ID | Dependency | Type | Blocking |
|---|---|---|---|
| S-004R-DEP-001 | Reviewer Directory API | Server contract | No — affects reviewer picker, Assign, Reassign (Phase 2) only |
| S-004R-DEP-002 | Audit paging field confirmation | Server confirmation | No |
| S-004R-DEP-003 | `documentUrl` byte-serving confirmation | Server confirmation | No |

None blocks the Review Queue, Workspace, Locking, Draft Save, Approve, Reject, Audit or Statistics work packages.

# Work Package References

`.agent/plans/S-004R-Client-Implementation-Plan.md` WP-CS004R-01 … WP-CS004R-14, in dependency order:

1. Foundations (characterization tests, fixtures)
2. Review API layer
3. Compatibility layer (fieldId + highlight)
4. Permissions
5. Review queue
6. Read-only workspace
7. Locking
8. Draft editing
9. Approve / Reject
10. Assignment (Phase 1 through the lookup abstraction)
11. Audit
12. Statistics
13. Integration
14. Production hardening

# Acceptance Criteria

- **AC-8.1** Characterization tests for all protected components pass before and after every package (protected components below).
- **AC-8.2** All 22 integration gaps are closed by the sections referenced in the behavior spec; no gap is invented or dropped.
- **AC-8.3** Every work package passes build, lint, unit, integration, regression, architecture and protected-component validation; `NOT RUN` is never recorded as `PASS`.
- **AC-8.4** Reviewer directory absence does not block any package other than Phase 2 assignment/reassignment enhancements.
- **AC-8.5** No existing route, viewer behavior, field navigation, highlighting or repository integration regresses.

# Implementation Constraints

- **IC-1** Protected components (Lock Section 5) — behavior-frozen; additive, optional-prop exceptions only, each preceded by characterization tests: `DocumentViewerPanel`, `DocumentViewerService`, `DocumentNavigationService`, `ViewerSynchronizationService`, `HighlightOverlayLayer`, `useDocumentContentQuery`, `DocumentViewerPage`, `ExtractionViewerPage`, repository integration, `apiClient.requestJson`, the legacy `reviewWorkspace.service` normalizer, the `/documents/:documentId/review` route.
- **IC-2** Untouched: `ReviewWorkbenchPage`, `review.validation.ts`, `ProcessingStatusPage`, `WorkflowApprovalPage`, `EnterpriseReviewWorkspacePage` (cleanup candidate, separate task).
- **IC-3** Branch `IDP-<ID>`, commit `<ID>: <summary>`, PR per `.agent/pr-templates/`.
- **IC-4** Minimal diff; no formatting sweeps; refactor only code introduced for the current task.
- **IC-5** Do not hard-code assignment behavior; integrate reviewer lookup through the `ReviewerLookupProvider` abstraction only.

# Architecture Decisions

All decisions D01–D12 plus the component decisions are LOCKED in `S-004R-Client-Architecture-Lock.md` Section 2 and Section 5. This leaf restates none of them as new decisions.

# Backlog References

- `S-004R-DEP-001` Reviewer Directory API Dependency — Medium — blocks assignment/reassignment enhancements only (`.agent/backlog/items/S-004R-DEP-001.md`).
- `.agent/plans/S-004R-Client-Backlog.md` — 14 work packages with priority, risk and dependencies.

# Implementation Plan References

- `.agent/plans/S-004R-Client-Implementation-Plan.md` — package scope, acceptance criteria, dependency graph, testing, validation, roadmap, risks.
- `.agent/plans/S-004R-Client-Feature-Decomposition.md` — F01–F20 feature map to work packages.

# Traceability References

| Leaf section | Source |
|---|---|
| Overview, R1–R10 | `S-004R-Enterprise-Review-Experience.md` Sections 1–24 |
| AC-1..AC-7, IC-1, IC-2 | `S-004R-Client-Architecture-Lock.md` Sections 2, 5 |
| R6, SR-2 | Approved reviewer assignment strategy (Lock Section 9) + `S-004R-DEP-001` |
| Work packages | `S-004R-Client-Implementation-Plan.md` Section 1 |

Every requirement, constraint and decision above is cited from an approved source; nothing is added, removed or altered.

# Rule-based review (FR-7D.7)

Hidden in the current build: the rule cards, the Approve dialog and the override. The re-check on commit and the field marks are active.

- The review panel lists failing Error rules under "Rule Errors" and Warning rules under "Rule Warnings". Only errors mark a field and count towards "fields to fix". When the schema turns off "Highlight failed fields", errors are listed but no field is marked.
- Layout (interim, until the product-wide design): "Rule Errors" and "Rule Warnings" are separate cards with a coloured edge, an icon and a count. Each item shows the reviewer message, with the field name below it as a link to the field. The Approve dialog follows the admin Invite user dialog: title, note, document card, two-column summary, the same Rule Errors and Rule Warnings cards, labelled text areas and Cancel and Approve at the bottom right.
- Edits are re-checked on the server (`POST /reviews/{id}/validate`) 400 ms after the reviewer stops typing, so fixing a value clears its issue before saving. Nothing is saved.
- The Approve dialog lists failing Error rules. Without `Review.Override` the reviewer cannot approve until the values are fixed. With it, an Override Reason is required and is sent as `overrideReason`. The server records it in the audit trail. Warnings are listed and never block.
- When the server refuses an approval (422 `ValidationRulesFailed`), its `ruleIssues` are shown in the dialog.
- Rules are re-checked when the reviewer finishes a value (focus leaves the field, or Enter), not on every keystroke. A rule that now passes disappears.
- Not evaluated: when a rule's field was not extracted (issue `evaluation: 'notEvaluated'`), the rule is not shown to the reviewer at all: no message, no card, no count, no block. This follows ABBYY: a rule cannot run without its field, and a field appears only if it is in the schema.
- Multi-field rules: an issue may carry `relatedFields`. Its message shows on every involved field, and the list links to each.
- A rule issue that names no field on the form and none in the schema is a schema design problem and is not shown to reviewers (the schema designer is warned when the schema is saved: server side). 
- Server contract (additive, optional): `evaluation` and `relatedFields` on each validation issue.

# Known issues: old pages

These pages are not in the menu but still open by address. They are left as they are (decision of 2026-12-22, work item 0001); each should be repaired or removed in its own work item.

- `/review/queue` and `/processing-status`: the page crashes ("Something went wrong"). Its export column also joins only the newest 100 exports
- `/review/approvals`: stays on "Loading"; the server answers 405
- `/review/workbench`: only asks for a document ID
- `/processing/validation`: stays on "Fetching mock validation results"; the server answers 404
- The OCR page under Processing was not tested

# Implementation Log

| Task | Date | Change | Gates |
|---|---|---|---|
| IDP-1003 | 2026-12-01 | R-ABBYY structured data form: tables, groups, multiple-items fields, column hiding and menu, required markers, rule-error list, Next error, arrow-key grid navigation | See PR |
| IDP-1004 | 2026-12-01 | Review pane: schema fields only, unextracted optional fields hidden, table cells as flat cards with table and row, no grid or column menu, viewer highlights only shown fields | See PR |
| BUG-0017 | 2026-12-03 | Documents tab: repository status follows `reviewStatus` (InReview / NeedsReview) and the inbox query refetches on mount | See PR |
| BUG-0024 | 2026-12-04 | `useReviewLock`: one lock request per open (synchronous in-flight guard, so a re-run effect no longer sends a second `newSession` that the server refuses as held-by-other for the same user); a lock granted after the reviewer already left is released (`exit`) so reopening is not a self-lock. Workspace page seeds the review session when the store's `reviewId` differs (not a component ref), so the lock hook's unmount `sessionReset` (run once on mount by StrictMode on a cached reopen) no longer makes the post-acquire `sessionStarted` wipe the lock; leaving then releases it and the review returns to Needs Review. Review/Documents lists refresh after the exit unlock settles | See PR |
| IDP-1008 | 2026-12-02 | Pinned package version in the review header; document label on matched fields | See PR |
| IDP-RULES | 2026-12-03 | FR-7D.7: errors and warnings listed apart; highlightFailedFields honoured; live re-validation through POST /validate; approve gate with override reason and `Review.Override` permission; 422 ruleIssues shown. New `ruleBasedReview.test.tsx` 5/5; permission test updated to seven permissions; tsc clean; full vitest 1226/1227 (the one failure, `inputResizeGuard.test.tsx`, also fails on the base commit); `npm run build` PASS; lint NOT RUN (no ESLint config) |
| IDP-RULES | 2026-12-03 | Rule Errors / Rule Warnings cards in the review panel; Approve dialog restyled like the Invite user dialog | review-workspace tests 438/438 PASS |
| IDP-RULEVAL | 2026-12-04 | Rule validation behaviour: commit-time re-check, Not Evaluated card, multi-field messages, hidden unknown-field issues, empty card for not-extracted schema field named by a rule. ruleBasedReview.test.tsx extended; tsc clean; review-workspace vitest 444/444 | See PR |
| IDP-5 | 2026-12-15 | Phase 1 concurrent review client: per-tab lock session (sessionId/lockGeneration in slice, saves, approve/reject), 30 s heartbeat replacing 3-minute renewal, activity tracking, 15/20 min inactivity dialog with Continue Reviewing, 5 s retry and resume only on server confirmation, 423 reason mapping (held-by-other, session-expired, session-replaced, released-by-admin) and 409 conflict messages, holder-name read-only banner with Refresh and Re-open, pagehide keepalive/logout/exit unlock, in-app unsaved-edits leave dialog, queue/document list invalidation, read-only 30 s polling and focus refetch, Review Status badge on Documents grid, Release Review Lock (Review.ForceUnlock) in queue menu and review page. New useReviewLockSession.test.tsx 7/7; tsc clean; lint 0 errors; review-workspace vitest 448/448 | See PR |
| IDP-5 | 2026-12-16 | Step 16-18 client gaps: Save Draft / Approve / Reject always shown but disabled unless the lock is owned and active (TC-004 tests); sidebar and link navigation guarded for unsaved edits through a click-capture guard in Navigation showing the Leave dialog; banner/dialog mobile CSS; `reviewStatus` mapped into the repository item and Documents grid shows Needs Review / In Review, else the document status (TC-022) | See PR |
| IDP-5 | 2026-12-17 | Review UX fixes: read-only banner has one Refresh (Return To Queue and Retry removed; header keeps Back to Review Queue); Release Review Lock inside the banner for Review.ForceUnlock; owner no longer opens a second lock session after acquiring; save notices auto-dismiss after 5 s with a close button (errors stay until closed); owner banner shows "Locked by you" without expiry time. review-workspace vitest 450/450; tsc clean | See PR |
| IDP-5 | 2026-12-18 | Lock hand-off: a viewer who watched another reviewer hold the lock no longer auto-acquires when it is released; once the workspace refetch confirms the lock is gone a "Document Available for Review" popup (Yes, Start Reviewing / No, Continue Viewing) is offered, closes after 30 s unanswered and never acquires on its own; Yes calls the existing atomic acquire (first request wins, others get 423 and stay read-only); popup closes and "{name} is now reviewing this document." shows when another user wins. Read-only poll 30 s to 5 s (polling, no push channel). Tests: useReviewLockHandoff.test.tsx | See PR |
| IDP-5 | 2026-12-20 | Regression fix, review opens read-only on a fresh document: the lock session left in the store after leaving a review is cleared on unmount, so reopening a review acquires a new lock instead of running on the released session (that session's heartbeat got 423 and turned the page read-only); server: a failing user-directory name lookup no longer fails a lock that was already granted (name is display-only) | See PR |
| IDP-5 | 2026-12-19 | Admin release vs take-over: the Release Review Lock dialog offers "Release Lock" (lock only) and "Release & Take Over" (release then the existing atomic acquire); the releasing administrator never sees the hand-off popup; others still get it or the "{name} is now reviewing" notice | See PR |
| BUG-0022 | 2026-10-22 | AB#571874 bugfix: an empty table cell (e.g. in a manually added row) stored as Validated is editable in the review grid and cards; a Validated cell with a value stays read-only until reopened. | See PR |
| BUG-0018 | 2026-12-20 | AB#571664: updated `StatusBadge.tsx` `InReview` icon from `'🟦'` to `'🟣'` so all document status indicators use consistent circular shapes; updated `phase2.test.tsx` regression test | See PR |
| BUG-0025 | 2026-12-22 | Documents search clear icon clears the filter at once; In Review lookup pages at 100 (no pageSize over 100); Review panel shows only "Extraction Unavailable" for a document with no extracted data | See PR |
| SPEC-REVIEW | 2026-12-22 | Docs only: Current Implementation section added from the code at 6f0fd84; superseded statements marked in place | Tests NOT RUN |
| 0001 | 2026-12-22 | R5 F2: schema picker in the review workspace; Approve off until a schema is picked. `SchemaChoiceBanner.test.tsx` | (pending) |
| 0001 | 2026-12-22 | Old pages (review queue, approvals, workbench, validation, OCR) recorded as known issues; not changed | (none: no code) |
| 0001 | 2026-12-23 | The retired re-extraction flag (`requiresReExtraction`) removed from the client documents; the reject dialog already had no such option (`v1FieldReview.test.tsx`) | (none: no code) |
| 0001 | 2026-12-23 | Approve saves first; when that save is refused (for example text in a number field) the page now says why at the top: "Not approved. Draft not saved: ...". It stayed silent before (`ReviewCompletionFlow.test.tsx`) | (pending) |
| 0001 | 2026-12-23 | Values filled by AI are marked, counted and filtered, and "Validate all" leaves them to the reviewer (`aiValues.test.tsx`) | (pending) |
| TBD | 2026-12-24 | Lock taken over by another administrator: the previous reviewer's tab turns read-only within about 5 s (was up to 30 s) or at once after a refused save or approval, names the new holder, offers Release Review Lock, and never takes the lock back on its own (`useReviewLockTakeover.test.tsx`) | Vitest, lint, build NOT RUN |
