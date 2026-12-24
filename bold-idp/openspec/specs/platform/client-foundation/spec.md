# Client Foundation

Spec format: leaf-v3
Specification ID: C-FOUNDATION
Domain: platform
Repository: client
Status: AS-BUILT (describes the code; product approval of the leaf is pending)

Everything a change in any module depends on: start-up, providers, routes, guards, HTTP clients, state, query keys, refresh, shared components, configuration and build. Module behaviour is in the module leaves (`openspec/specs/INDEX.md`).

## 1. Start-up and providers

`src/main.tsx` installs `installInputResizeGuard()`, then renders `StrictMode > AppProviders > AppErrorBoundary > App`.

`AppProviders` order (outer to inner): Redux `Provider` > `QueryClientProvider` > `LocalizationProvider` > `BrowserRouter` > `SessionExpiryBridge`, `LiveDocumentUpdates`, page.

- React Query defaults: `staleTime` 30 s, `retry` 1, `refetchOnWindowFocus` false. Many hooks override them; read the hook before assuming a default.
- `AppErrorBoundary` is inside the providers. An error thrown by a provider or by the two bridge components is not caught by it.
- `BrowserRouter` is not a data router, so `useBlocker` is unavailable. In-app leave prompts use `registerNavigationGuard` (section 7).
- `StrictMode` runs effects twice in development. "First run" flags in effects are unsafe (see the comment in `DocumentHistoryPanel`).

## 2. Routes

Path constants: `src/app/routing/RouteConstants.ts`. Registration: `src/app/routing/routes.tsx`. All routes are imported eagerly; there is no code splitting.

Public (`AuthLayout`): `/login`, `/forgot-password`, `/reset-password`, `/session-expired`, `/accept-invitation`.

Signed in (`ProtectedRoute > MainLayout`). "Guard" is the `SectionGuard` section, see section 3.

| Path | Page | Guard | Leaf |
|---|---|---|---|
| `/` | redirect to `/dashboard` | none | S-011 |
| `/dashboard` | `DashboardPage` | none | S-011 |
| `/analytics` | `AnalyticsPage` (Insights, Live health, Transactions, Errors) | analytics | S-011 |
| `/monitor` | `MonitorPage`, redirects to `/analytics?tab=...` | monitor | S-011 |
| `/documents/upload` | `UploadPage` | upload | C-DOCUMENTS |
| `/documents/repository` | `DocumentInboxPageV2` | none | C-DOCUMENTS |
| `/documents/:documentId`, `/documents/:documentId/viewer` | `DocumentWorkspacePage` (in `DocumentViewerPage.tsx`) | none | C-DOCUMENTS |
| `/documents/:documentId/status` | `modules/processing-status` page | none | C-PROCESSING |
| `/documents/:documentId/extraction` | `ExtractionViewerPage` | none | C-PROCESSING |
| `/documents/:documentId/classification` | `ClassificationViewerPage` | classification | C-PROCESSING |
| `/documents/:documentId/review` | legacy `ReviewWorkspacePage` | review | C-PROCESSING |
| `/documents/:documentId/audit` | `PlaceholderPage` | none | none |
| `/reviews/queue` | `ReviewQueuePage` | review | S-004R |
| `/reviews/:reviewId/workspace` | `EnterpriseReviewWorkspacePage` | review | S-004R |
| `/review/queue` | `modules/processing` status page (legacy) | review | C-PROCESSING |
| `/review/workbench`, `/review/workbench/:documentId` | `ReviewWorkbenchPage` (legacy) | review | C-PROCESSING |
| `/review/approvals` | `WorkflowApprovalPage` (demo) | review | C-PROCESSING |
| `/processing/ocr`, `/processing/validation` | demo pages | processing | C-PROCESSING |
| `/processing/classification/:documentId` | `ClassificationViewerPage` | processing | C-PROCESSING |
| `/processing/extraction`, `/processing/extraction/:documentId` | `ExtractionViewerPage` (without an id it shows an error) | processing | C-PROCESSING |
| `/integrations` and children | `IntegrationsLayout` + page | integrations | S-009, S-009B to S-009F, C-DESTINATIONS |
| `/admin` | `AdminPage` | admin | C-ADMIN |
| `/admin/schemas`, `/admin/schemas/:packageId` | catalog, editor | `SchemaManagementGuard` (`Schema.Read`) | S-005R |
| `/admin/organizations`, `/admin/settings` | `PlaceholderPage` | none | none |
| `/unauthorized` | `UnauthorizedPage` | none | here |

Integrations children: `email-sources`, `watched-folders`, `sftp-sources`, `api-sources`, `api-sources/new`, `api-sources/:sourceId`, `destinations`, `deliveries`, `environment-variables`. A child whose flag is off redirects to `/integrations`.

Redirects: `/upload` to `/documents/upload`; `/processing-status` to `/review/queue`; `/ocr-viewer` to `/processing/ocr`; `/extraction-viewer` to `/processing/extraction`; `/processing/classification` to `/documents/repository`; `/admin/users`, `/admin/roles`, `/admin/audit` to `/admin`. Unknown paths go to `/404`. `/500` is a placeholder.

`AppRoutes.integrationsEmail` (`/integrations/sources/email`) is a constant with no registered route.

Traps:
- `/review/*` is legacy and `/reviews/*` is current. The sidebar and every current link use `/reviews/*`.
- `DocumentRepositoryPage.tsx`, `DocumentWorkspacePage.tsx` and `DocumentStatusPage.tsx` in `modules/document-repository/pages` are one-line re-exports.
- Two components are named `ProcessingStatusPage` (`modules/processing`, `modules/processing-status`) and two are named `EnterpriseReviewWorkspacePage` (the live one is `features/review-workspace/pages/`; the one in `components/` is unreachable).

## 3. Access control

Rules: S-MR. Code: `src/app/access/`.

- `ProtectedRoute` checks only `auth.status === 'authenticated'`; otherwise it goes to `/login` with `state.from = pathname` (the query string is not kept).
- `SectionGuard` renders `UnauthorizedPage` in place; the URL does not change.
- `canAccess(user, section)`:

| Section | Permission |
|---|---|
| documents | always |
| review | `Review.Read` |
| integrations | `Integrations.Read` |
| monitor, analytics | `Analytics.Read` |
| adminUsers | `Admin.Users.Manage` |
| adminAudit | `Admin.Audit.Read` |
| adminAi | `Admin.Ai.Manage` |
| adminSchemas | `Schema.Read` |
| admin | any of the four admin sections |
| upload, processing | `Documents.Upload` |
| classification | `Documents.Classify` |

- `effectivePermissions` (`features/review-workspace/permissions/rolePermissions.ts`): an explicit `user.permissions` array always wins, even when empty. The role map is used only when there is no array (offline mock users).
- With no user at all, `canAccess` and `useHasPermission` return true. That is for isolated component tests; the shell is behind `ProtectedRoute`.
- Exception to "permissions only": the Home blocks also look at role names (S-011).

## 4. HTTP clients

Three clients share `src/services/httpBase.ts` (token storage, `authorizationHeader()`, `reportUnauthorized()`). Do not add a fourth.

| Client | Used by | Timeout | Retry inside the client | Error class | Notes |
|---|---|---|---|---|---|
| `services/apiClient.ts` `requestJson`, `requestMultipart` | most modules | 60 s; uploads 300 s | none | `ApiError` (`status`, `fieldErrors`, `correlationId`) | timeout throws plain `Error('Request timed out')` |
| `features/review-workspace/api/reviewHttpClient.ts` `reviewRequest` | `/reviews*` | 15 s, only when the caller passes no `signal` | one, network failure only, same correlation id | `ReviewApiError` (`status`, `problem`) | sends `X-Correlation-ID`, returns `{ data, etag, status }`, accepts relative paths under `/api/v1` |
| `features/schema-management/api/schemaHttpClient.ts` | `/schema-packages*` | none | none | `SchemaApiError` (`status`, `title`, `fieldErrors`, `problems`) | returns ETag and headers, handles `FormData`; status 0 = server unreachable |

- URL: `buildApiUrl(path)` = `VITE_BOLD_IDP_API_BASE_URL` ?? `VITE_BOLD_IDP_SERVER_URL` ?? empty (same origin), plus the path. Paths come from `API_ENDPOINTS` in `services/apiRoutes.ts` or the per-client endpoint files.
- 401 calls the handler registered by `SessionExpiryBridge` (not for `/auth/login`). 403 asks for a session re-read (not for `/auth/*`).
- `describeErrorBody` reads ProblemDetails (`detail`, then `message`, `error`, `title`) and `errors[] {field, message}`. Use `errorText(error, fallback)` for text shown to a person; it removes repeats.
- Many server bodies arrive wrapped as `{ data }`. Each API file unwraps for itself; there is no shared unwrap helper.
- Raw `fetch` is used where a blob, `keepalive` or CSV is needed. Such calls must add `authorizationHeader()` and should call `reportUnauthorized()`. Calls that do not are listed in `openspec/architecture/Client-Known-Gaps.md` (CG-01, CG-02, CG-07).

Full endpoint list: `openspec/architecture/Api-Integration-Map.md`.

## 5. State

Server data lives in React Query. Redux (`src/store/index.ts`) holds:

| Slice | Purpose | Status |
|---|---|---|
| `auth` | `status`, `user` (roles, permissions, scopes, test-role backup) | in use |
| `tenant` | `activeTenant` | in use |
| `reviewSession` | review lock, dirty fields, rowVersion | in use (S-004R) |
| `reviewWorkspaceSelection` | selected review field | in use (S-004R) |
| `processingStatus` | `/documents/:id/status` page | in use |
| `documentRepository` | old repository grid | registered, no reachable screen reads it |
| `notifications` | toast list | registered, nothing dispatches or reads it |
| `settings` | `locale`, `mockMode` (default true) | registered, not read; it does not control mock mode |

`auth` and `tenant` are preloaded from the saved session before the first render.

Browser storage:

| Key | Store | Content |
|---|---|---|
| `bold-idp-auth-token` | localStorage | bearer token |
| `bold-idp.mock-session` | sessionStorage | signed-in user and tenant (real sessions too, despite the name) |
| `boldidp.review.seenAssignments.<userId>` | localStorage | up to 500 opened review ids |
| `onedrive_imported_documents` | localStorage | leftover of the unreachable OneDrive screen; still read by `getDashboardDocuments` |

The theme is kept only in `document.documentElement.dataset.theme` and resets to light on reload.

## 6. Refresh and polling

`LiveDocumentUpdates` is one heartbeat for status views: every 5 s while a loaded document is Queued or Processing or for 120 s after a user action, otherwise every 30 s. Hidden tabs skip the tick; returning to the tab ticks at once.

Each tick invalidates `['documents','repository']`, `['monitoring','pipeline'|'overview'|'summary']`, `['reviewQueue']`, and `['reviews']` and `['reviews','stats']` with `exact: true`, then calls `emitLiveDocumentRefresh()` for screens outside React Query. `exact` matters: an open review workspace (`['reviews', id, 'workspace']`) must not reload under the reviewer.

After an action that changes documents, call `notifyDocumentRepositoryChanged()` (`services/document.service.ts`). It speeds up the heartbeat, refreshes the lists, and reloads Home and the legacy queue.

Query keys by area. A new query must sit under the right prefix, or it will not refresh.

| Prefix | Data |
|---|---|
| `['documents','repository', ...filters]` | Documents list |
| `['documents', id, 'workspace' \| 'classification' \| 'extraction' \| 'lifecycle']` | one document |
| `['documents','confidence-index']` | list used by the Review queue |
| `['document-status', id]` | `useDocumentStatusQuery` |
| `['history', id, filters]` | document history |
| `['reviewQueue', ...]` | queue rows, tab counts, sidebar badge |
| `['reviews', id, 'workspace' \| 'audit']`, `['reviews','stats']`, `['reviews','assignable-reviewers']` | review |
| `['review-workspace', id]` | legacy review page |
| `['monitoring', ...]` | Home, Analytics |
| `['exports', ...]` | deliveries, export badges |
| `['email-sources' \| 'folder-sources' \| 'sftp-sources' \| 'api-sources', ...]` | intake sources |
| `['admin', ...]` | users, audit, AI settings |

`['documents', id, 'lifecycle']` is shared by two hooks with different query functions (`classification.queries.ts` and `extraction.queries.ts`). Both call `GET /documents/{id}/status`, but the extraction one requires the full payload while the other fills gaps.

The schema catalog and schema editor do not use React Query (S-005R).

## 7. Shared building blocks

| Need | Use | Notes |
|---|---|---|
| Text, checkbox, radio, select | `shared/syncfusion/SfInput`, `SfCheckBox`, `SfRadio`, `SfSelect` | written like native inputs; the host span lets React remove what Syncfusion moved |
| Modal | `features/schema-management/catalog/components/ModalShell` | React portal with focus trap; Escape works only when `onClose` is passed |
| Loading, empty, error | `shared/components/StateViews` | `ErrorState` shows "Try again" only with `onRetry` |
| Paging | `shared/components/PaginationFooter` | sizes 10, 25, 50; corrects a page beyond the last one |
| Metadata and confidence text | `shared/metadata` | the only place that formats them (S-005R R2) |
| Status mapping | `models/LifecycleState.ts` `toLifecycleState`, `resolveProgress` | unknown status becomes Processing |
| Failure text | `models/failureMapping.ts` | failure code, then stage, then a general text |
| History drawer | `features/history` `DocumentHistoryPanel` | the one history UI |
| Leave prompt | `shared/navigation/unsavedNavigationGuard.ts` | sidebar clicks only; one guard at a time; not `navigate()` calls or Back |
| Charts | `shared/reference/ReferenceVisuals` | SVG line, bars, donut; Syncfusion Charts is not a dependency |

Confidence arrives as 0 to 1 from most endpoints and as 0 to 100 from some. `confidenceToPercent` reads a value above 1 as a percent. `resolveDocumentConfidence` picks classification confidence, then `confidence`, then extraction confidence, and returns null (never 0) when nothing was sent. The common bands are High at 90 and above, Medium 70 to 89, Low below 70; the exceptions are in CG-16.

Syncfusion constraints seen in the code:
- Syncfusion components move their own DOM nodes. Wrap them in an element React owns, and avoid unmounting a Grid, Switch or SplitButton during its own click handler. The schema catalog hides itself instead of unmounting for this reason.
- `DialogComponent` moves outside the React root, so React handlers inside it do not fire. Use `ModalShell`.
- Grid cell templates need a stable identity (module level or `useCallback`), or cells can turn empty after a data change.
- `inputResizeGuard` works around an ej2-inputs crash on window resize. Do not remove it without checking that library version.
- `shared/components/SyncfusionWrappers.tsx` exports plain HTML stand-ins named `GridComponent`, `TextBoxComponent` and `DialogComponent`. Check the import path before assuming a real Syncfusion control.

Localization: `useLocalization().t(key)` with `en.ts` only. Most text is written inline.

## 8. Shell

`MainLayout`: sidebar `Navigation`, a top bar with the theme toggle, and the page.

Sidebar: Work (Home, Documents, Review), Connect (Integrations), Operate (Analytics, Administration). An entry without access is not rendered. There is no Monitor, Upload or Processing entry.

Review badge = Needs Review total + In Review assigned to me. "N new" counts open reviews assigned to me (first 50) that I have not opened in this browser. Both poll every 60 s and run only with `Review.Read`.

Sign out: release an owned review lock (reason `logout`) while the token is valid, `POST /auth/logout`, clear storage, clear the query cache, clear Redux, go to `/login`.

`AIDrawer` and `UnderDevelopment` exist but no reachable screen uses them.

## 9. Configuration

Vite variables are fixed at build time. Types: `src/vite-env.d.ts`.

| Variable | Default | Effect |
|---|---|---|
| `VITE_BOLD_IDP_API_BASE_URL` | empty | API host; empty = same origin. An empty string still wins over the next one |
| `VITE_BOLD_IDP_SERVER_URL` | unset | used only when the first is undefined |
| `VITE_BOLD_IDP_USE_MOCKS` | off | `true` = built-in sample data, no server |
| `VITE_BOLD_IDP_PDF_VIEWER_RESOURCE_URL` | Syncfusion CDN, `ej2/35.1.37` | PDF viewer worker files |
| `VITE_BOLD_IDP_EXPORTS_ENABLED` | on unless `false` | Export column, Deliveries |
| `VITE_BOLD_IDP_EMAIL_SOURCES_ENABLED`, `..._WATCHED_FOLDERS_ENABLED`, `..._SFTP_SOURCES_ENABLED`, `..._API_SOURCES_ENABLED` | on unless `false` | intake pages |
| `BOLD_IDP_DEV_API_TARGET` (dev server only, no `VITE_` prefix) | `http://localhost:56433` | proxy for `/api` and `/health` |

The Dockerfile passes only the API base URL and two PDF viewer variables. Turning a feature flag off in an image needs a new build argument. `VITE_BOLD_IDP_PDF_VIEWER_SERVICE_URL` is set there but never read by the code.

Runtime (nginx): `BOLDIDP_API_UPSTREAM` (default `http://api:8080`), `BOLDIDP_MAX_UPLOAD_SIZE` (default `100m`). nginx proxies `/api/`, `/health/` and `/swagger`, serves `index.html` for unknown paths, and caches `/assets/` for a year.

Mock mode covers only code that checks `isServerApiConfigured()`: sign-in, the Home document list, one document's workspace, the document status page, the demo pages, and uploads (which try the server first and fall back). The Documents list, reviews, schemas, integrations, analytics and administration always call the server.

## 10. Constraints

- Tests sit beside the code or in a `test`, `tests` or `__tests__` folder; Vitest runs `src/**/*.{test,spec}.{ts,tsx}` in jsdom with `src/test/setup.ts`.
- `@syncfusion/*` comes from an internal registry (`.npmrc`) with version `*`.
- `src/**/*.d.ts` is ignored by git except `src/vite-env.d.ts`.
- Styles are two global sheets, `styles/global.css` and `styles/reference.css`, plus a few module sheets under `modules/integrations`. Class names are global.

## Acceptance Criteria

- AC-1 Every route in `routes.tsx` is in section 2 with its guard.
- AC-2 A 401 from any of the three clients while signed in ends on `/session-expired` once, with token and session removed.
- AC-3 A background refresh never reloads an open review workspace.
- AC-4 With `permissions: []`, no guarded page opens.

Tests: `src/app/routing/*.test.tsx`, `src/app/access/*.test.ts*`, `src/app/providers/*.test.tsx`, `src/services/*.test.ts*`, `src/shared/**/*.test.ts*`, `src/models/*.test.ts`.

# Implementation Log

| Date | Task | Work item | Type | What changed | Sections updated |
|---|---|---|---|---|---|
| 2026-12-22 | SPEC-REVIEW | not assigned | docs | First version, written from the source at commit 6f0fd84. No code change. Tests NOT RUN | All |
