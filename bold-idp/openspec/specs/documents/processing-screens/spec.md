# Processing and Legacy Screens

Spec format: leaf-v3
Specification ID: C-PROCESSING
Domain: documents
Repository: client
Status: AS-BUILT (product approval of the leaf is pending)

Screens that are still routed but are not in the sidebar. Some work on real data, some are demos. Check the table before fixing or extending one; the current screen for the same job is often elsewhere.

## 1. Which screens are real

| Route | Component | Data | State |
|---|---|---|---|
| `/documents/:id/status` | `modules/processing-status/pages/ProcessingStatusPage` | `GET /documents/{id}/status` | Works. Linked from the classification and extraction viewers |
| `/documents/:id/classification`, `/processing/classification/:id` | `modules/classification/pages/ClassificationViewerPage` | `GET /documents/{id}/classification`, `.../status`, `POST .../classification/override` | Works. The two routes need different permissions |
| `/documents/:id/extraction`, `/processing/extraction/:id` | `modules/extraction/pages/ExtractionViewerPage` | `GET /documents/{id}/extraction`, `.../status` | Works |
| `/documents/:id/review` | `features/review-workspace/pages/ReviewWorkspacePage` | `GET /documents/{id}/status`, `/review-workspace`, `/content`, `/file` | Superseded by S-004R. Two calls send no token (CG-02) |
| `/review/queue` | `modules/processing/pages/ProcessingStatusPage` | `GET /processing/stages` (sample), `GET /documents` | Superseded by `/reviews/queue` |
| `/review/workbench/:id` | `modules/review/pages/ReviewWorkbenchPage` | document workspace and extraction | Browser-only draft; nothing is saved to the server |
| `/processing/ocr` | `modules/ocr/pages/OcrViewerPage` | `GET /processing/ocr` (sample) | Demo |
| `/processing/validation` | `modules/validation/pages/ValidationResultPage` | `GET /review/validation` | Demo; buttons do nothing |
| `/review/approvals` | `modules/approvals/pages/WorkflowApprovalPage` | `GET /review/approvals` | Demo; buttons do nothing |

The server's `/processing/ocr`, `/processing/extraction`, `/processing/stages`, `/review/queue` and `/review/workbench` are sample controllers (`MockContracts/MockContractControllers.cs`). It has no `GET /review/validation`, and `/review/approvals` accepts POST only, so the validation and approval pages stay on "Loading" with a console error outside mock mode.

The S-004R lock (IC-2) keeps `ReviewWorkbenchPage`, `review.validation.ts`, the legacy `ProcessingStatusPage` and `WorkflowApprovalPage` unchanged. Removing them is a product decision.

## 2. Document status page

Redux (`processingStatusSlice`), reloaded every 30 s; the record is cleared on leaving.

`processingStatusRecordSchema` accepts only Queued, Processing, Completed, Failed, ReviewRequired and "Review Required". Any other value, for example Rejected, Uploaded or InReview, fails parsing and shows an error on this page and on the two viewers that load the same status (CG-19).

Missing values become neutral ones (0, empty, `Warning`), never sample data. Action links are enabled by progress: extraction from 30, classification 40, validation 70, review 80. "Open validation" and "Open review" lead to the demo page and the legacy review page.

`toneForStatus` tests for "Review Required" with a space, but the schema normalises to `ReviewRequired`, so that status gets the default tone.

## 3. Classification viewer

- Zod schema: every property is required, including `allowOverride` and `candidateClasses`.
- Confidence is shown as sent, as a percent. Bands here are 95 and 80.
- Override needs `Documents.Classify`, `allowOverride` and at least one candidate. The choice starts on the first candidate, not on the detected type. A failed override shows no message. The request has no `reason`, which the server requires, so it always fails today (CG-29).
- After an override only the classification and lifecycle queries refresh; the Documents list follows on the next heartbeat.

## 4. Extraction viewer

- Bands here are 90 and 75, unlike the document page (90 and 70).
- `describeExtractionError` decides by HTTP status first: 401 and 403 access denied, 404 not found; text matching is only for errors without a status.
- `/processing/extraction` without an id always shows "Extraction unavailable".

## 5. Legacy document review

Waits for `useDocumentStatusQuery` (5 s poll while active, retries at 5, 10, 20 and 40 s, progress never moves back). Queued and Processing show `ProcessingStateView`; Failed shows `ProcessingFailedView`; if the status call fails, the page continues. It is read only.

Highlight units are fixed to points in `workspaceHelpers.getPageBounds`, whatever the server sends.

`features/document-status/` (badges, progress) and `features/processing/` serve this page and the Documents list; they are not legacy.

## 6. Legacy workbench

Fields and rules are guessed from field names (`review.validation.ts`), and without extraction data the page fills in an invented invoice. Approve and reject change the browser copy only. Do not reuse this code in review work (S-004R AC-5).

## Acceptance Criteria

- AC-1 No screen marked Demo is linked from the sidebar.
- AC-2 Missing server values on the status page are shown as neutral values, not sample data.

Tests: `src/modules/processing-status/__tests__/`, `src/modules/classification/*.test.ts`, `src/modules/extraction/**/*.test.ts*`, `src/modules/review/pages/*.test.tsx`, `src/features/review-workspace/test/`. The validation, approval, OCR and legacy queue pages have no test beside them.

# Implementation Log

| Date | Task | Work item | Type | What changed | Sections updated |
|---|---|---|---|---|---|
| 2026-12-22 | SPEC-REVIEW | not assigned | docs | First version, written from the source at commit 6f0fd84. No code change. Tests NOT RUN | All |
