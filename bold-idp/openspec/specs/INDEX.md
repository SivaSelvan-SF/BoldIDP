# Specification Index

The one entry point to specs. Open one leaf per task: pick the one `Citable specs` row whose Scope covers the work, and update that file in place. Never copy a task spec into `openspec/specs/`. When no row fits, create a new leaf from `.agent/templates/spec.md` and add its row here, both only after the person confirms.

Not sure which row fits: `openspec/architecture/Client-Code-Map.md` maps source folders and symptoms to specs. Before fixing a defect, check `openspec/architecture/Client-Known-Gaps.md`. In leaves with a "Current Implementation" section, that section describes the code and wins over older text in the same file.

The Context Gate SPEC step accepts only a `Citable specs` path, and `harness.py verify` fails when a `spec.md` under `openspec/specs/` is not listed in one of these tables. A `Not specs` path that ends in `/` covers that whole folder.

## With every bug fix

Part of the fix, done without asking (policy: `.agent/policies/spec-sync.md`). Review the documentation even when the fix is small.

1. Linked leaf: compare the sections about the changed behaviour with the code after the fix. Correct what is wrong or outdated, add what is missing (rule, validation, error, permission, edge case), and add an Implementation Log row.
2. `openspec/architecture/Client-Known-Gaps.md`: delete the row when the fix closes a CG gap, and remove mentions of that id in the leaf. Add a row for a defect found but not fixed.
3. When affected, in `openspec/`: `Api-Integration-Map.md` (calls), `Client-Code-Map.md` (new, moved or no longer used files), `uiux/Screen-Catalog.md` and `uiux/Navigation-Specification.md` (routes, menus).
4. Another leaf is affected: `task.py done` accepts changes to the linked `spec.md` only. Name the other leaf and what is wrong in the summary, and add a follow-up task.
5. A request, response, status or permission changed: check the counterpart in `bold-idp-server`. Its leaf and gap register are updated in that repository's own task.
6. No leaf covers the code: ask the person before creating one.
7. Describe only what the code does. State tests that did not run as NOT RUN.
8. Say in the summary which documents changed, or that they were reviewed and already correct.

## Citable specs

| Domain | Spec id | Path | Scope | Repository |
|---|---|---|---|---|
| access-control | S-RBAC-DEMO | `openspec/specs/access-control/S-RBAC-DEMO/spec.md` | Temporary "Switch role (testing)" dropdown in the account menu (testing only) | client |
| administration | C-ADMIN | `openspec/specs/administration/tenant-admin/spec.md` | Administration page: users, invitations, roles, security log, AI settings and usage (AS-BUILT, approval pending) | client |
| documents | C-DOCUMENTS | `openspec/specs/documents/document-repository/spec.md` | Upload, Documents list, document page, history, reprocess, delete, downloads (AS-BUILT, approval pending) | client |
| documents | C-PROCESSING | `openspec/specs/documents/processing-screens/spec.md` | Document status, classification and extraction viewers, legacy review, workbench and demo screens (AS-BUILT, approval pending) | client |
| harness | HARNESS | `openspec/specs/harness/spec.md` | Delivery harness for the client: inner and outer gates, Docker build and image smoke, evidence, Context Gate, spec navigation, control-plane verify, task loop | client |
| identity | C-AUTH | `openspec/specs/identity/authentication/spec.md` | Sign-in, session, expiry, invitation, password reset (AS-BUILT, approval pending) | client |
| identity | S-MR | `openspec/specs/identity/multi-role/spec.md` | Multi-role access: menus, pages and buttons from server permissions and schema scopes; session refresh. Server counterpart in bold-idp-server | client |
| integrations | S-009 | `openspec/specs/integrations/spec.md` | Integrations as a whole: requirements and their state, layout, navigation, source health | client |
| integrations | C-DESTINATIONS | `openspec/specs/integrations/destinations/spec.md` | Destinations (REST, database, SFTP), field and table mapping, environment variables (AS-BUILT, approval pending) | client |
| integrations | S-009B | `openspec/specs/integrations/S-009B/spec.md` | Client export and delivery: Export column on Documents, Deliveries page, export drawer, retry. Depends on S-009A (server) and S-009 | client |
| integrations | S-009C | `openspec/specs/integrations/565804-EmailSources-spec/spec.md` | Email sources: Microsoft 365, Gmail and IMAP intake page, add/edit dialog, activity. Server counterpart in bold-idp-server | client |
| integrations | S-009D | `openspec/specs/integrations/565804-FolderWatcher-spec/spec.md` | Watched folders: local server folder intake page, add/edit dialog with Browse and Test, folder activity. Server counterpart in bold-idp-server | client |
| integrations | S-009E | `openspec/specs/integrations/S-009E/spec.md` | REST API sources: API key, HMAC signing, intake. Server counterpart in bold-idp-server | client |
| integrations | S-009F | `openspec/specs/integrations/S-009F/spec.md` | SFTP sources next to Watched folders: list, add/edit, poll now, pause/resume, activity. Server counterpart in bold-idp-server | client |
| operate | S-011 | `openspec/specs/operate/S-011/spec.md` | Home (KPIs, drop zone, pipeline, attention list, documents per day) and Analytics (Insights, Live health, Transactions, Errors with CSV; formerly Monitor) from real server data. Server counterpart ST-011 in bold-idp-server | client |
| operate | S-012 | `openspec/specs/operate/S-012/spec.md` | Auto approval (Phase 1): approve when every mandatory field has a value at or above its confidence threshold; "Auto Approved" status | client |
| platform | C-FOUNDATION | `openspec/specs/platform/client-foundation/spec.md` | Start-up, routes, guards, HTTP clients, state, query keys, refresh, shared components, configuration (AS-BUILT, approval pending) | client |
| review-experience | S-004R | `openspec/specs/review-experience/S-004R/spec.md` | Review queue, workspace, locking, draft, approve, reject, audit | client |
| schema-management | S-005R | `openspec/specs/schema-management/S-005R/spec.md` | Schemas: catalog, editor (fields, classifier), import, export, duplicate, reprocessing; metadata shown on documents | client |

## Not citable

| Path | Reason | Use instead |
|---|---|---|

## Not specs

| Path | What it is |
|---|---|
| `openspec/specs/identity/S-010/` | S-010 implementation parts (supporting material) |
| `openspec/specs/integrations/565804-EmailFolderImplementationdocs/` | S-009C/S-009D implementation parts (supporting material) |
| `openspec/specs/review-experience/S-004R/v1-client-workflow-addendum.md` | S-004R v1 client workflow addendum |
| `openspec/specs/schema-management/S-005R/S-005R-Schema-Management-Enhancement.md` | S-005R enhancement document |
| `openspec/specs/schema-management/S-005R/alignment-report.md` | S-005R alignment report |
| `openspec/specs/schema-management/S-005R/client-specification.md` | S-005R full client specification (supporting material for the leaf) |
| `openspec/specs/schema-management/S-005R/governance-clarification-register.md` | S-005R governance clarification register |
| `openspec/specs/schema-management/S-005R/m1-baseline-failure-register.md` | S-005R M1 baseline failure register |
| `openspec/specs/schema-management/S-005R/m1-r2-governance-register.md` | S-005R M1 R2 governance register |
| `openspec/specs/schema-management/S-005R/m1-server-contract-evidence.md` | S-005R M1 server contract evidence |
| `openspec/specs/schema-management/S-005R/planning.md` | S-005R planning |
| `openspec/specs/schema-management/S-005R/schema-package-api-contract.md` | S-005R schema package API contract |
| `openspec/specs/schema-management/S-005R/viewer-metadata-placement-decision.md` | S-005R viewer metadata placement decision |
| `openspec/specs/schema-management/S-005R/workpackages/` | S-005R work packages |
| `openspec/specs/schema-management/S-005R/wp22-path-a-spec-draft.md` | S-005R WP-22 path A draft |
| `openspec/specs/schema-management/S-005R/wp23-wp24-path-a-spec-draft.md` | S-005R WP-23/WP-24 path A draft |
| `openspec/architecture/Client-Code-Map.md` | Source folder and symptom to spec, unreachable files |
| `openspec/architecture/Client-Known-Gaps.md` | Defects and gaps found in the client code (CG ids) |
| `openspec/architecture/Api-Integration-Map.md` | Every server call the client makes |
| `openspec/architecture/review-experience/` | S-004R full architecture documents |
| `docs/integrations/` | S-009 contract and package drafts (`README.md` is the entry point) |
