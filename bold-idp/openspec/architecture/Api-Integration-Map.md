# Bold IDP
# API Integration Map

Version: 2.0
Status: AS-BUILT (client code at commit 6f0fd84)
Repository: bold-idp
Purpose: every server call the client makes, the function file that makes it, and the leaf spec that owns it.

Client rules, timeouts, error classes and refresh: `openspec/specs/platform/client-foundation/spec.md` (C-FOUNDATION) sections 4 to 6. Request and response fields: the TypeScript types in the listed file. `Api-Mock-Contract-List.md` is an older sample list and not a contract.

---

# 1. Base URL

`src/services/apiRoutes.ts`, in this order:

1. `VITE_BOLD_IDP_API_BASE_URL`
2. `VITE_BOLD_IDP_SERVER_URL` (only when the first is undefined; an empty string counts as set)
3. empty = the same origin as the web app

There is no localhost default in the code. In Docker, nginx forwards `/api` to the server. With `npm run dev`, Vite forwards `/api` and `/health` to `BOLD_IDP_DEV_API_TARGET`, default `http://localhost:56433`.

An empty base URL does not mean "no server". Sample data is used only with `VITE_BOLD_IDP_USE_MOCKS=true`.

All paths below start with `/api/v1`.

# 2. Rules for new calls

- Pages call a function in a service or API file, not `fetch`.
- Use `requestJson` or `requestMultipart` (`services/apiClient.ts`), `reviewRequest` for `/reviews`, `schemaRequest` for `/schema-packages`. They add the token and handle 401.
- Bodies may arrive as `{ data }` or bare. Unwrap both.
- Send the token; never send a tenant id. The server takes tenant and user from the session.
- Concurrency: reviews send `rowVersion` in the body; schema packages send `If-Match`; destinations send `version` in the body.

# 3. Calls in use

## 3.1 Sign-in (C-AUTH)

| Method | Path | File |
|---|---|---|
| POST | `/auth/login`, `/auth/logout` | `services/auth.service.ts` |
| GET | `/auth/session` | `services/auth.service.ts` |
| POST | `/auth/forgot-password`, `/auth/password-reset/inspect`, `/auth/reset-password` | `services/passwordReset.service.ts` |
| POST | `/auth/invitations/inspect`, `/auth/invitations/accept` | `services/invitation.service.ts` |

## 3.2 Documents (C-DOCUMENTS, C-PROCESSING)

| Method | Path | File |
|---|---|---|
| POST | `/documents/upload` (multipart) | `services/upload.service.ts` |
| GET | `/documents` | `services/document.service.ts` (Home, legacy queue), `services/monitor.service.ts` (Transactions: `stage`, `schema`, `status`, `from`, `page`, `pageSize`) |
| GET | `/documents/repository` | `modules/document-repository/documentRepository.inbox.service.ts` |
| GET | `/documents/{id}/workspace` | `services/document.service.ts` |
| GET | `/documents/{id}/extraction` | `modules/extraction/` |
| GET | `/documents/{id}/status` | `services/DocumentStatusService.ts`, `modules/processing-status/`, the two viewers |
| GET | `/documents/{id}/history` | `features/history/` |
| GET | `/documents/{id}/file` | PDF viewers (blob) |
| GET | `/documents/{id}/download`, `/documents/{id}/export/{format}` | `services/document.service.ts` (blob) |
| POST | `/documents/reprocess`, `/documents/delete`, `/documents/{id}/request-review` | `services/document.service.ts` |
| GET | `/documents/{id}/classification` | `modules/classification/` |
| POST | `/documents/{id}/classification/override` | `modules/classification/` |
| GET | `/documents/{id}/review-workspace`, `/documents/{id}/content` | legacy review page, without a token (CG-02) |

## 3.3 Reviews (S-004R), `features/review-workspace/api/reviewApi.ts`

| Method | Path |
|---|---|
| GET | `/reviews`, `/reviews/stats`, `/reviews/reviewers`, `/reviews/{id}/workspace`, `/reviews/{id}/audit` |
| POST | `/reviews/{id}/lock`, `/lock/heartbeat`, `/unlock`, `/draft`, `/validate`, `/approve`, `/reject`, `/assign`, `/reassign` |

Not the same as `/review/*` (section 4).

## 3.4 Schema packages (S-005R), `features/schema-management/api/schemaPackageEndpoints.ts`

| Method | Path |
|---|---|
| GET, POST | `/schema-packages` |
| GET, DELETE | `/schema-packages/{id}` (DELETE archives; optional `reason`) |
| POST | `/schema-packages/{id}/enable`, `/disable`, `/duplicate`, `/reset`, `/schema/impact` |
| PUT | `/schema-packages/{id}/schema`, `/classifier` (`If-Match`). `/validation` and `/mapping` are in the API file, but no reachable screen saves them |
| GET | `/schema-packages/{id}/usage`, `/export`, `/export/download`, `/schema-packages/reprocessing` |
| POST | `/schema-packages/import/validate`, `/schema-packages/import` (multipart) |

`/restore` and `/validate` have client functions that no screen uses.

## 3.5 Intake sources (S-009C, D, E, F)

| Method | Path | File (under `modules/integrations/`) |
|---|---|---|
| GET, POST, PUT, DELETE | `/email-sources[/{id}]` | `email/emailSourcesApi.ts` |
| POST | `/email-sources/{id}/pause`, `/resume`, `/poll-now`, `/reconnect`, `/email-sources/test` | same |
| GET | `/email-sources/folders`, `/activity`, `/settings`, `/oauth/result` | same |
| POST | `/email-sources/oauth/{provider}/start` | same |
| GET, POST, PUT, DELETE | `/folder-sources[/{id}]` | `folders/watchedFoldersApi.ts` |
| POST | `/folder-sources/{id}/pause`, `/resume`, `/check-again`, `/folder-sources/test` | same |
| GET | `/folder-sources/browse`, `/settings` | same |
| GET, POST, PUT, DELETE | `/sftp-sources[/{id}]` | `sftp/sftpSourcesApi.ts` |
| POST | `/sftp-sources/{id}/pause`, `/resume`, `/poll-now`, `/sftp-sources/test` | same |
| GET | `/sftp-sources/settings` | same |
| GET | `/source-activity` | watched folders and SFTP |
| GET, POST, PUT, DELETE | `/api-sources[/{id}]` | `api-sources/apiSourcesApi.ts` |
| GET | `/api-sources/settings`, `/api-sources/{id}/requests` | same |
| POST | `/api-sources/{id}/enable`, `/disable`, `/signing/enable`, `/signing/disable`, `/api-key/regenerate`, `/api-key/revoke-previous`, `/hmac-secret/regenerate`, `/hmac-secret/revoke-previous` | same |

## 3.6 Destinations, variables, exports (C-DESTINATIONS, S-009B)

| Method | Path | File |
|---|---|---|
| GET, POST, PUT, DELETE | `/integrations/destinations[/{id}]` | `modules/integrations/hooks/useIntegrationDestinations.ts`, without a token (CG-01) |
| POST | `/integrations/destinations/test`, `/sample`, `/database/inspect`, `/database/tables` | `destinations/destinationsApi.ts` |
| GET | `/integrations/destinations/preview-documents[/{documentId}]` | same |
| GET, POST, PUT, DELETE | `/integrations/environment-variables[/{id}]` | `environment/environmentVariablesApi.ts` |
| GET | `/exports`, `/exports/monitoring`, `/exports/{id}`, `/exports/{id}/history`, `/exports/{id}/attempts` | `features/review-workspace/fieldReview/exportsApi.ts` |
| POST | `/exports/{id}/retry` | same |

## 3.7 Home and Analytics (S-011)

| Method | Path | File |
|---|---|---|
| GET | `/analytics/summary` (`range=7d\|30d`), `/analytics/corrections` (`range`, `top`), `/analytics/sources` (`range`) | `services/analytics.service.ts` |
| GET | `/analytics/timeseries` (`metric=documents\|stp\|throughput\|queue\|duration`, `range=6h\|7d\|30d`, `interval=hour\|day`) | same |
| GET | `/monitor/pipeline`, `/monitor/overview` | `services/monitor.service.ts` |
| GET | `/monitor/errors` (`q`, `level`, `schema`, `from`, `to`, `page`, `pageSize`; `format=csv`) | same |

## 3.8 Administration (C-ADMIN)

| Method | Path | File |
|---|---|---|
| GET, POST | `/admin/users` | `modules/admin/users/userAdmin.service.ts` |
| PUT, DELETE | `/admin/users/{id}` | same |
| POST | `/admin/users/{id}/disable`, `/enable`, `/resend-invitation`, `/invitation-link`, `/reset-password`, `/password-reset-link` | same |
| GET | `/admin/users/schema-options`, `/admin/audit-logs` | same |
| GET, PUT | `/ai/settings` | `modules/admin/ai/aiSettings.service.ts` |
| POST | `/ai/settings/test`, `/ai/settings/models` | same |
| GET | `/ai/usage` | same |

# 4. Sample and unused paths

Do not build on these.

| Path | State |
|---|---|
| `/processing/ocr`, `/processing/stages`, `/processing/extraction` | sample data from the server's mock controllers; used by legacy screens (C-PROCESSING) |
| `/review/validation`, GET `/review/approvals` | called by demo pages; the server has no such route |
| `/review/queue`, `/review/workbench`, `/documents/{id}/review` and its `/save`, `/approve`, `/reject`, `/fields` | constants only, no caller |
| `/tenants/current`, `/processing/jobs/{id}/progress` | called only by service files that nothing imports |
| `/tenants/{id}`, `/tenants/dashboard`, `/documents/recent`, `/documents/{id}/export-status`, `/admin/summary`, `/admin/health` | constants only, no caller |
| `/documents/{id}/complete`, `/documents/reprocess/candidates` | called only by components that no route shows |
| `/integrations/sources`, `/integrations/email`, `/onedrive` | called only by files that no route shows |
