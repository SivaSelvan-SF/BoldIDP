# Client Code Map

From a file, route or symptom to the leaf spec that owns it, at commit 6f0fd84. Spec ids are resolved in `openspec/specs/INDEX.md`. Known defects: `Client-Known-Gaps.md`. Server calls: `Api-Integration-Map.md`.

## 1. Folder to spec

| Path under `src/` | Spec |
|---|---|
| `main.tsx`, `app/`, `store/`, `shared/`, `styles/` | C-FOUNDATION |
| `app/access/` | S-MR (rules), C-FOUNDATION section 3 (permission table), S-RBAC-DEMO (`testRoleSwitch.ts`) |
| `services/apiClient.ts`, `apiRoutes.ts`, `httpBase.ts`, `sessionExpiry.ts`, `liveDocumentActivity.ts` | C-FOUNDATION |
| `services/auth.service.ts`, `invitation.service.ts`, `passwordReset.service.ts`, `modules/authentication/` | C-AUTH |
| `services/document.service.ts`, `upload.service.ts`, `workspacePayload.ts` | C-DOCUMENTS |
| `services/analytics.service.ts`, `monitor.service.ts` | S-011 |
| `services/DocumentStatusService.ts`, `hooks/`, `features/document-status/`, `features/processing/` | C-PROCESSING |
| `modules/dashboard/`, `modules/analytics/`, `modules/monitor/`, `modules/monitoring/` | S-011 |
| `modules/upload/`, `modules/document-repository/`, `features/document-inbox/`, `features/documents/`, `features/history/` | C-DOCUMENTS |
| `modules/classification/`, `extraction/`, `processing-status/`, `processing/`, `ocr/`, `validation/`, `approvals/`, `review/` | C-PROCESSING |
| `features/review-workspace/` | S-004R |
| `features/review-workspace/fieldReview/` | S-004R for field states (`fieldReview.ts`); S-009B for everything about exports |
| `features/schema-management/` | S-005R |
| `modules/admin/` | C-ADMIN; the Schemas tab is S-005R |
| `modules/integrations/overview/`, `pages/`, `components/` | S-009 |
| `modules/integrations/email/`, `folders/`, `api-sources/`, `sftp/` | S-009C, S-009D, S-009E, S-009F |
| `modules/integrations/destinations/`, `environment/`, `hooks/` | C-DESTINATIONS |
| `modules/integrations/deliveries/` | S-009B |

## 2. Symptom to starting point

| Symptom | Start at |
|---|---|
| A list or badge does not refresh | C-FOUNDATION section 6: is the query key under a refreshed prefix; was `notifyDocumentRepositoryChanged()` called |
| Edits lost or page reloads during review | the `exact: true` rule, C-FOUNDATION section 6; lock session, S-004R |
| Review page read-only for the lock owner | S-004R Lock session, points 2 and "Editing needs" |
| Approve disabled | `approvalGate` in `fieldReview.ts`: a field is still NeedsReview, or the lock is not owned |
| 401 on one screen only | raw `fetch` without `authorizationHeader()`: CG-01, CG-02, CG-07 |
| Button shown but the server answers 403 | S-MR C-3; CG-05, CG-20 |
| Confidence differs between screens | `shared/metadata`, `resolveDocumentConfidence`; CG-16 |
| Wrong document status or progress | `models/LifecycleState.ts`; `normalizeRepositoryStatus` (Documents); `processingStatus.schemas.ts` (status page) |
| Highlight missing or misplaced | C-DOCUMENTS section 4 (`coordinateUnit`); S-004R Viewer |
| Table rows mixed up in extraction | `groupTableFields`, `buildUniqueFieldIds`; S-004R Editing and saving |
| Schema save refused | S-005R Editor: 412, 428, 409 `BreakingChange` |
| Field setting lost after a schema save | S-005R Field model: `normalizeField`, `schemaContractTranslator` |
| Export badge wrong | S-009B section 0; CG-15 |
| Payload differs from the preview | C-DESTINATIONS section 3: client and server mappers must match |
| Export columns missing in the database | C-DESTINATIONS section 4: table state |
| Blank grid cells, or a "removeChild" error | C-FOUNDATION section 7, Syncfusion constraints |
| Works with `npm run dev`, fails in Docker | C-FOUNDATION section 9: build-time variables, nginx limits |

## 3. Before changing shared code

| File | Also check |
|---|---|
| `services/httpBase.ts`, `apiClient.ts` | sign-in, session expiry, all three clients |
| `models/LifecycleState.ts` | Documents, document page, status page, Home, legacy review |
| `app/providers` live updates | every polling screen; an open review |
| `shared/syncfusion/*` | every form |
| `features/review-workspace/permissions/rolePermissions.ts` | access for the whole app, despite its folder |
| `ModalShell` (in `features/schema-management`) | dialogs in admin, integrations, analytics |
| `styles/global.css`, `reference.css` | class names are global |

## 4. Files no route reaches

Found by following imports from `src/main.tsx`; tests were not counted as users. Some have passing tests. Do not extend them, and check here first when an edit has no effect. Removing them is a separate decision.

- `features/documents/reprocess/`: `ReprocessMenu`
- `features/review-workspace/`: `audit/auditExport`, `components/` (`EnterpriseReviewWorkspacePage`, `ExtractionFieldsGrid`, `ReviewStatsStrip`, `SelectedFieldInspector`, `ViewerErrorBoundary`, `WorkspaceSkeletons`, `index`), `dashboard/`, `mappers/fieldIdentity`, `reconciliation/`, `routes/index`, `pages/index`, `types/index`, `index`, `status/` (`documentStatus`, `emptyStates`, `lifecycleMonitor`, `repositoryReviewAlignment`)
- `features/schema-management/`: `catalog/mocks/`, `components/PackageMetadataPanel`, `futureCompatibility/`, `workspace/SchemaPackageWorkspacePage`, `workspace/schemaFieldPaths`, `workspace/mocks/`, `workspace/api/` (`readmeDesignerApi`, `schemaValidationApi`), `workspace/components/` (`ClassifierRulesPanel`, `DestinationMappingPanel`, `DocumentationPanel`, `GovernanceSummaryPanel`, `MappingEntriesPanel`, `ReadmeDesigner`, `TestAssetsPanel`, `TestsPanel`, `ValidationPanel`)
- `hooks/useProcessingStatusQuery`, `models/ProcessingStatusDto`, `models/index`, `services/ProcessingStatusService`, `services/tenant.service`
- `modules/classification/pages/ClassificationResultPage`, `modules/dashboard/pipelineStages`, `modules/documents/pages/`
- `modules/document-repository/`: `components/` (`DocumentActions`, `DocumentFilters`, `DocumentGrid`, `RepositoryToolbar`, `StatusBadge`), `documentRepositorySelectors`, `documentTypeOptions`, `index`, `pages/DocumentRepositoryPage`
- `modules/integrations/`: `components/` (`ConnectorConfigDialog`, `IntegrationConnectorGrid`, `IntegrationDestinationForm`, `IntegrationDestinationsTab`, `IntegrationSourceForm`, `IntegrationSourcesTab`, `OneDriveConfigModal`), `connectorCatalog`, `email/` (`EmailActivityTab`, `EmailInboxPage`, `EmailSetupWizard`, `emailIntakeApi`, `emailSourceTypes`), `hooks/useIntegrationSources`, `pages/IntegrationsPreview`, `services/oneDrive*`
- `shared/components/`: `AIDrawer`, `PageHeader`, `UnderDevelopment`

Two names exist twice, one live and one not: `EnterpriseReviewWorkspacePage` (live in `pages/`) and `SchemaPackageWorkspacePage` (live in `pages/`).
