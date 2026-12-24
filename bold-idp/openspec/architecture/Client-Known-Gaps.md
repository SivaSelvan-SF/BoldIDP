# Client Known Gaps

Differences between the client code and the specified or expected behaviour, found by reading the source at commit 6f0fd84 (2026-12-22). Nothing here was fixed, and none was reproduced in a running application. Server gaps: `Server-Known-Gaps.md` in bold-idp-server. Confirm an item before changing code. When one is fixed, delete its row and update the leaf spec.

Paths are under `src/`. "RW" is `features/review-workspace`, "SM" is `features/schema-management`, "INT" is `modules/integrations`.

## High

| ID | Gap | Where | Effect |
|---|---|---|---|
| CG-01 | Destination list, create, update, pause and delete send no bearer token and do not report 401 | `INT/hooks/useIntegrationDestinations.ts` | The server endpoint needs a signed-in user. The page can work only where the server allows its development placeholder identity (`Identity:AllowPlaceholderAuthentication`), and then not as the signed-in user |
| CG-02 | The legacy review page loads its workspace and content without a token | `RW/services/reviewWorkspace.service.ts` `requestReviewWorkspace`, `RW/services/DocumentViewerService.ts` `getDocumentContent` | `/documents/:id/review` has the same dependency. The document status page still links to it |
| CG-03 | Approve with unsaved edits saves a draft first; if that save fails, the page returns without a notice. A lost lock (423) or refusal (403) still changes the page state; a conflict (409), server error or network failure shows nothing | `RW/pages/EnterpriseReviewWorkspacePage.tsx`, `result.kind === 'save-failed'` | The reviewer clicks Approve and sees nothing happen. Save Draft shows the message for the same failure (`saveDraftNotice`) |
| CG-04 | Editing a user always sends every role with `allSchemas: true` | `modules/admin/users/UserDialog.tsx` `submit` | Saving a user whose roles are limited to some schemas gives them all schemas, without a warning |
| CG-05 | The schema editor is not read-only without `Schema.Manage`. Only the JSON view and the classifier check it; the field grid, Add, Delete and Save changes do not. New Schema and Import Package are not checked either | `SM/workspace/SchemaPackageEditor.tsx` (`canSave`), `SM/catalog/components/SchemaCatalogGrid.tsx` | Contradicts S-MR C-3. The server still refuses |
| CG-28 | Reject sends only a reason; the server requires `notes` as well (server SG-01) | `RW/pages/EnterpriseReviewWorkspacePage.tsx`, `submitReject` | Every reject is refused with 400 and the dialog stays open |
| CG-29 | Classification override sends no `reason`; the server requires it and answers 500 (server SG-04) | `modules/classification/classification.service.ts` | Override always fails, and the page shows no message |
| CG-30 | The reviewer list calls `GET /reviews/reviewers`, which the server does not have (server SG-15) | `RW/api/reviewApi.ts`, `RW/assignment/useAssignableReviewers.ts` | The dialog silently offers only the signed-in user |

## Medium

| ID | Gap | Where | Effect |
|---|---|---|---|
| CG-06 | The 15 s review timeout is not applied when the caller passes a signal | `RW/api/reviewHttpClient.ts` `fetchOnce` | Queue, workspace, stats and audit reads, which pass React Query's signal, can wait forever |
| CG-07 | Raw downloads do not report a 401 | `services/document.service.ts` (download, data export), `modules/document-repository/pages/viewer/PdfViewerSurface.tsx`, `DocumentViewerService.loadDocument`, `SM/api/schemaHttpClient.ts` `downloadSchemaFile` | An expired session shows a download error instead of Session Expired |
| CG-08 | The sign-in page shows demo credentials in every build | `modules/authentication/pages/LoginPage.tsx` | Visible in production. Only the pre-filled values are limited to development |
| CG-09 | The test role switch is in every build | `shared/components/TestRoleSwitch.tsx` | Marked temporary in S-RBAC-DEMO; there is no flag |
| CG-10 | "Approved by" counts and filters only the current page | `features/document-inbox/pages/DocumentInboxPageV2.tsx` | Counts do not match the total; a page can look empty |
| CG-11 | Uploads always send the mock user id as `UserId`, and rename files by a list that depends on pages visited | `services/upload.service.ts`; no caller passes `userId` | Wrong uploader if the server trusts the field; unexpected "(1)" names |
| CG-12 | An unrecognised `GET /documents` body falls back to sample documents, and Home adds `onedrive_imported_documents` from localStorage | `services/document.service.ts` `extractDocumentList`, `readOneDriveImports` | Invented documents could appear on Home with a real server |
| CG-13 | Rule failures are not listed in review, and there is no way to override them | `RW/pages/EnterpriseReviewWorkspacePage.tsx`, `RW/components/ExtractionReviewPanel.tsx` (commented as Phase 2) | A 422 shows one message. `Review.Override` has no effect in the client. S-004R FR-7D.7 describes the hidden version |
| CG-14 | The Documents list asks for the review queue without checking `Review.Read` | `modules/document-repository/documentRepository.inbox.service.ts` `fetchInReviewLookup` | For other roles each refresh causes a 403 and an extra session read |
| CG-15 | Export status is joined from the newest 100 exports only | `RW/fieldReview/exportsApi.ts` | Older completed documents show "Not Exported" and get no Retry |
| CG-17 | The reprocessing list stops polling after one failed call | `SM/workspace/components/ReprocessingStatus.tsx` `useReprocessingDocuments` | "Reprocessing" marks can freeze until a reload |
| CG-18 | The catalog's document type filter covers the current page only, and the Retry button of its error state does nothing | `SM/catalog/components/SchemaCatalogGrid.tsx` | Missing results; dead button |
| CG-19 | The status schema rejects Rejected, Uploaded, InReview and Approved | `modules/processing-status/processingStatus.schemas.ts` | Status, classification and extraction pages show an error for such documents |
| CG-20 | Pause and Resume of a destination, and Sync, Start, Pause, Resume of sources, are not checked for `Integrations.Manage`. Deleting a destination asks for no confirmation | `INT/destinations/DestinationsPage.tsx`, source pages | Buttons that the server refuses; accidental deletes |
| CG-21 | Typed destination secrets go into `configurationJson` and `credentialPath` as plain text | `INT/destinations/DestinationWizard.tsx`, `DestinationsPage.tsx` | Conflicts with S-009 AC-2. The server stores them as sent and returns them to any signed-in user (server SG-20) |
| CG-31 | The destination preview never finds approved documents, because the server looks under another tenant id (server SG-02) | `INT/destinations/usePreviewDocument.ts` | Preview always shows sample data |
| CG-22 | `package-lock.json` is git-ignored, but the Dockerfile and gate `00-install` run `npm ci` | `.gitignore`, `Dockerfile` | A clean checkout cannot build the image or run the gate |

## Low

| ID | Gap | Where |
|---|---|---|
| CG-16 | Confidence bands differ: 90/70 in most places, 90/75 in the extraction viewer and legacy workbench, 95/80 in the classification viewer and `ConfidenceIndicator` | see `C-FOUNDATION` section 7 |
| CG-23 | PDF viewer files come from the Syncfusion CDN at a fixed version while npm versions are `*`; fonts come from Google | `PdfViewerSurface.tsx`, `styles/global.css` |
| CG-24 | Demo screens with buttons that do nothing are routed | C-PROCESSING |
| CG-25 | `RolesPanel` and `testRoleSwitch.ts` are hand copies that no longer match the current permissions | C-ADMIN section 3 |
| CG-26 | The email page text says "IMAP (Outlook or Gmail)"; the source type accepts any IMAP server | `INT/email/EmailSourcesPage.tsx` |
| CG-27 | Import text says a schema is inactive "because another active schema already handles this document type"; several can be active | `SM/import/components/PackageImportShell.tsx` |

## Specified but not built

| Item | Specified in |
|---|---|
| Public mobile upload page (SCR-020) and its links | CLIENTPKG-016, S-009 IC-7 |
| Storage platforms as sources (SharePoint, cloud storage) | S-009; shown as "Coming soon" |
| Connector forms rendered from a server catalogue | S-009 AC-3. Each connector has its own hand-written form |
| Export filter on Documents, retry dialog, export notice after approve, delivery filters beyond status | S-009B |
| Rules, Validation and Export Mapping tabs in the schema editor | S-005R R5, R7 |
