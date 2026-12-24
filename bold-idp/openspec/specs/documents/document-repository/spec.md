# Documents: Upload, List, Viewer, History

Spec format: leaf-v3
Specification ID: C-DOCUMENTS
Domain: documents
Repository: client
Status: AS-BUILT (product approval of the leaf is pending)

Covers upload, the Documents list, the read-only document page, reprocess, delete, downloads and the shared history drawer. Review is S-004R, export badges and the export drawer are S-009B, auto approval is S-012. Older design documents (`docs/architecture/S-002R-document-repository.md`, `docs/work-packages/CLIENTPKG-006*`, `CLIENTPKG-011*`) are background; this leaf describes the code.

## 1. Files

| Concern | Path |
|---|---|
| Upload page, Home drop zone | `src/modules/upload/pages/UploadPage.tsx`, `src/modules/dashboard/components/UploadDropZone.tsx` |
| Upload rules and call | `src/services/upload.service.ts` |
| Documents list | `src/features/document-inbox/pages/DocumentInboxPageV2.tsx` |
| List data, filters, counts | `src/modules/document-repository/documentRepository.inbox.service.ts`, `documentRepository.queries.ts` |
| Column plan, source names | `src/features/document-inbox/pages/repositoryColumns.ts`, `documentSources.ts` |
| Row actions | `src/features/documents/reprocess/`, `src/features/documents/delete/`, `src/features/document-inbox/pages/DocumentMoreMenu.tsx` |
| Document page | `src/modules/document-repository/pages/DocumentViewerPage.tsx`, `pages/viewer/` |
| Document calls | `src/services/document.service.ts`, `src/services/workspacePayload.ts` |
| History | `src/features/history/` |

`src/modules/document-repository/components/` (`DocumentGrid`, `DocumentFilters`, `DocumentActions`, `RepositoryToolbar`, `StatusBadge`), `documentRepositorySelectors.ts` and `documentTypeOptions.ts` belong to an older grid that no route shows. Change `DocumentInboxPageV2` instead.

## 2. Upload

Rules (`validateUploadFile`), the same on both entry points:

| Rule | Value |
|---|---|
| Types | PDF, JPG, PNG by MIME type; by extension (`.pdf .jpg .jpeg .png`) only when the browser gives no type |
| Size | above 0, at most 50 MB |
| Files per batch (Upload page) | 20; extra files are dropped with a message |

- `UploadPage`: three uploads in parallel. When every file succeeds it opens the Documents list at once. With any failure it stays, shows the summary, and the button becomes "Retry N Failed". Invalid files stay listed and are not sent.
- `UploadDropZone`: one file after another, no batch limit, stays on Home.
- Request: `POST /documents/upload`, multipart, 300 s timeout. The file is sent twice, as `Document` and `file`. Other parts: `fileName`, `fileType`, `fileSize`, `UserId`, `SourceSystem=bold-idp-web`, `SourceDocumentType` (`General` by default), `sourceChannel` (`web` or `drag-and-drop`), optional `notes` and `documentTypeHint`. `TenantId` is deliberately not sent.
- Neither entry point passes a user id, so `UserId` is always the built-in mock user id (CG-11). The server must take the uploader from the session.
- A file whose name matches one in the in-memory documents list is renamed "name (1).ext" before sending. That list is filled by Home and by earlier uploads, so the renaming depends on which pages were opened.
- The returned `document` object contains client-made values (confidence 91, uploader name). Use only `documentId` and `message` from it.

## 3. Documents list

Route `/documents/repository`. Open to every signed-in user.

### 3.1 Data

`GET /documents/repository` with `page`, `pageSize`, `sortBy`, `searchText`, `source`, `documentType`, `schemaName`. The current server ignores them and returns the whole list, so search, filters, sort and paging happen in the client. If a response carries paging fields, the client trusts them and shows the filtered items as one page. In that case status counts and "Showing x of y" stop agreeing with the filter; check this before adding paging on the server.

Status is never sent, on purpose, so the count cards always cover all documents.

Every load also calls `GET /reviews?status=InReview&pageSize=200` to mark documents being reviewed. A failure is ignored. For users without `Review.Read` this call answers 403 each time (CG-14).

Refetch: 5 s while a listed document is active, plus the shared heartbeat. When the observed statuses change, `['reviewQueue']` and `['reviews']` are invalidated.

### 3.2 Status

`normalizeRepositoryStatus(status ?? documentStatus ?? businessStatus)`:

| Server value | Shown |
|---|---|
| Ready, ReviewRequired, NeedsReview | Review Required |
| InReview | In Review |
| Completed, Approved, Success | Completed |
| Rejected | Rejected |
| Failed | Failed |
| anything else, including Queued and Uploaded | Processing |

For Review Required and In Review the `reviewStatus` value wins. A document in the reprocessing list shows "Reprocessing" instead. A failed document with `failureReason` shows `failureDescription`, or the reason, in a tooltip on hover and focus.

Counts: the server's `metrics` block is used as a whole when it has any status count; otherwise the client counts the loaded documents. The two are never mixed.

### 3.3 URL parameters

`q`, `status`, `type`, `schema`, `source`, `approval` (`auto`, `reviewed`), `page`, `pageSize`. Defaults are removed from the URL, updates replace the history entry, and changing a filter resets the page. Search is debounced by 300 ms and matches name, id, type, schema and uploader.

"Approved by" shows only for All Documents and Completed. It counts and filters the current page only (CG-10). `autoApproved` comes from the server (S-012).

### 3.4 Grid

Columns: select (delete permission only), Name, Type, Schema, Source, Status, Export (flag on), Classification, Created, Updated, Actions. Widths are percentages that must total exactly 100, or the header drifts from the cells; `repositoryColumns.ts` holds one plan with Export and one without. Sort is fixed to newest first.

Clicking a row opens `/documents/:id` with `state.from` holding the current list URL. Clicks on checkboxes, the export badge and row action buttons do not.

"Export list" writes the visible page as CSV. It does not neutralise values that start with `=`, `+`, `-` or `@`; the history export does.

`EXPORT_FILTER_VISIBLE` is false, so the export filter is hidden and `?export=` is ignored.

### 3.5 Row actions

| Action | Permission | Shown when |
|---|---|---|
| Retry Export | `Documents.Classify` | export status is failed |
| Reprocess | `Documents.Classify` | Review Required, In Review or Failed, not already reprocessing, and `canReprocess` is not false |
| More: Download original file | none | always |
| More: Download data (JSON, XML, CSV, Excel) | none | enabled unless Processing |
| More: Delete, and the bulk Delete bar | `Documents.Upload` | enabled unless Processing |

- One main action per row; Retry Export wins over Reprocess.
- Reprocess: `POST /documents/reprocess {documentIds, reextract: false}` returns `queued` and `skipped` with reasons. The client always sends `reextract: false`. `ReprocessMenu` (whole groups) is not mounted anywhere.
- Delete: `POST /documents/delete {documentIds}` (server limit 500) after ticking "I understand this cannot be undone". Result: `deleted`, `skipped`, `filesNotRemoved`. Selection covers the current page and drops rows that leave the screen.
- Retry Export requeues only exports that failed permanently; when others are still retrying it says so.

The "Reprocessing" list is `GET /schema-packages/reprocessing`, polled every 10 s while there are items and every 15 s otherwise. One failed call stops the polling until a reprocess is started from this browser (CG-17).

## 4. Document page

Routes `/documents/:documentId` and `/viewer`. Read only.

- Data: `GET /documents/{id}/workspace` (flattened by `flattenWorkspacePayload`; `summary` wins for status, stage and progress), `GET /documents/{id}/extraction`, and the file.
- Extraction answers 404 while the document is in process. The page shows "Extraction in progress" and refetches extraction when processing ends. A reprocess also triggers that refetch.
- Safety net: if fields exist while the status still says active and the document is not reprocessing, it shows as Review Required.
- Actions: Download, Export Data, View History, Reprocess or Retry Export, Open Review (Review Required only), View Review Record (only for the state `Approved`; a Completed document has no such button). A document In Review has no Open Review button either.
- Open Review finds the review id with `resolveReviewIdForDocument`: it searches the queue by document name (first 25) and confirms by `documentId`. For a Ready document it first calls `POST /documents/{id}/request-review`.
- Fields: tables are rebuilt by `groupTableFields` from the server's `schemaPath` and `rowIndex`, or from names such as `Table.Column (2)` on older servers. Repeated fields get unique ids from `buildUniqueFieldIds`.
- Field confidence is shown as sent, as a percent (0 to 100). Low is below 70.
- PDF: the client downloads the file with the bearer token and passes a data URL to `PdfViewerComponent` (element id `document-viewer-pdf`). The viewer cannot send the token itself.
- Highlights are drawn only when the server sends `coordinateUnit` (`points` or `normalized`). The unit is never guessed. Selecting a field moves the viewer and the reverse; text selected in the PDF selects a field with a matching value.

The response is parsed with Zod (`extraction.schemas.ts`). A missing required property fails the whole panel.

## 5. History

`DocumentHistoryPanel` is the only history UI: this page, the Review queue, the Review workspace and the Analytics event log all read `GET /documents/{id}/history`.

- Category, user, event type and dates are server filters. Search is applied in the client.
- Accepts the current event shape and the older one (`type`, `user`, `occurredAt`). A missing category is derived from the event type.
- More than 100 events switch to a virtual list.
- Exports write the events on screen as CSV (with formula guard) or JSON.
- When the call fails and the parent gave fallback events, the panel shows them with a note.
- The parent owns `open`. Closing on outside click is handled by hand, because dropdown popups render outside the drawer.

## 6. Error handling

Downloads and data exports use raw `fetch`: a 401 shows "failed with status 401" and does not start the session-expiry flow (CG-07). Export answers 404 as "This document has no data to export yet.".

## Acceptance Criteria

- AC-1 A file above 50 MB, an empty file or an unsupported type is never sent.
- AC-2 Count cards do not change when a status card is selected.
- AC-3 The list state survives opening a document and going back.
- AC-4 No field highlight is drawn without a server coordinate unit.
- AC-5 Column plans total 100.

Tests: `src/modules/document-repository/**/*.test.ts*`, `src/features/document-inbox/pages/*.test.ts*`, `src/features/documents/**/*.test.ts*`, `src/features/history/*.test.ts*`, `src/modules/upload/pages/*.test.tsx`. `DocumentGrid.*.test.tsx`, `documentRepositorySelectors.test.ts` and `documentTypeOptions.test.ts` cover the unused grid.

# Implementation Log

| Date | Task | Work item | Type | What changed | Sections updated |
|---|---|---|---|---|---|
| 2026-12-22 | SPEC-REVIEW | not assigned | docs | First version, written from the source at commit 6f0fd84. No code change. Tests NOT RUN | All |
