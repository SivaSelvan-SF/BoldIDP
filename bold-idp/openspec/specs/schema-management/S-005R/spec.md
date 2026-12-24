# S-005R Enterprise Schema Administration And Metadata Experience — Client Specification

Spec format: leaf-v3
Specification ID: S-005R
Domain: schema-management
Repository: client
Status: IMPLEMENTED for metadata (R1 to R3), catalog, fields and classifier. Rules, validation and export mapping screens are not available (see Current Implementation)
Planning status: the BLOCKED marks below date from before the server package API existed

Derived, without behavior change, from:
- `openspec/specs/schema-management/S-005R/client-specification.md` (full client specification, revision 3)
- `openspec/specs/schema-management/S-005R/planning.md`
- `openspec/specs/schema-management/S-005R/workpackages/`

This leaf is the citable spec required by the Context Gate (`GATE SPEC: leaf-v3`). The full client specification stays the source of detail. If this leaf and the server specification S005R disagree, the server specification wins.

---

# Current Implementation (read this first)

What the code does at commit 6f0fd84. Schema administration is built and in use, although R4 below still says BLOCKED. Where an older section differs, this one is right about the code.

## Map

| Concern | Path (under `src/features/schema-management/`) |
|---|---|
| Catalog (Admin > Schemas tab and `/admin/schemas`) | `catalog/components/SchemaCatalogGrid.tsx` |
| Create, duplicate, export, import | `catalog/components/SchemaCreationDialog.tsx`, `DuplicatePackageDialog.tsx`, `PackageExportShell.tsx`, `import/components/PackageImportShell.tsx` |
| Editor (in the catalog and at `/admin/schemas/:packageId`) | `workspace/SchemaPackageEditor.tsx` |
| Field rules and tree edits | `workspace/schemaFieldModel.ts`, `workspace/schemaFieldTree.ts`, `workspace/components/AddFieldDialog.tsx` |
| Classifier | `workspace/components/ClassifierEditorPanel.tsx`, `ClassifierAdvancedRules.tsx` |
| Change preview, reprocessing | `workspace/components/SchemaChangeDialog.tsx`, `ReprocessingStatus.tsx` |
| HTTP, endpoints | `api/schemaHttpClient.ts`, `api/schemaPackageEndpoints.ts`, `api/schemaArtifactApi.ts`, `catalog/api/` |
| Server format | `api/schemaPackageMapper.ts`, `api/schemaContractTranslator.ts`, `api/validationRuleTranslator.ts` |

Not reachable from any route: `workspace/SchemaPackageWorkspacePage.tsx` (the live page of that name is in `pages/`), `ValidationPanel`, `MappingEntriesPanel`, `DestinationMappingPanel`, `ClassifierRulesPanel`, `DocumentationPanel`, `ReadmeDesigner`, `TestsPanel`, `TestAssetsPanel`, `GovernanceSummaryPanel`, `PackageMetadataPanel`, `schemaFieldPaths.ts`, `futureCompatibility/`. Several have passing tests, which do not mean the feature is available.

## Catalog

- Server paging through `useSchemaCatalogQuery`, a hand-written hook, not React Query. Invalidating a query key does not refresh it; call `refetch()`.
- Columns: Package Name, Source (Prebuilt, Imported, Custom), Fields, Rules, Status switch, Actions. The Document Type filter covers the loaded page only (CG-18). Archived schemas are never requested.
- Row main action Edit; menu Duplicate, Export, Delete from `allowedActions`. Duplicate and Export are disabled while inactive. Prebuilt schemas cannot be deleted.
- Several schemas of one document type can be active. Activation answers 409 with the reason when something is missing.
- Before deactivating, `GET /schema-packages/{id}/usage` is checked and a dialog lists documents under review or processing. A failed check does not block. Delete shows the same notice; it is `DELETE`, which archives.
- New schema: name (required, 100 characters, unique among the first 100 schemas, compared with names and document types) and category (required, fixed list). The name is also sent as the document type.
- Import: `.zip`, 2 MB, checked by the server (`/import/validate`) as soon as the file is chosen, then `/import`.
- The editor opens in place and the grid stays mounted but hidden, to avoid Syncfusion DOM errors.

## Editor

- Two files only: `schema.json` (Fields) and `classifier.json` (Classification), each with a Visual and a JSON view. No General, Validation, Settings, Export Mapping, README or test tabs. Whatever the package holds for those stays on the server. Field mapping for deliveries is in C-DESTINATIONS.
- The whole package loads with one `GET /schema-packages/{id}`; the ETag (or `"<packageVersion>"`) goes back in `If-Match`. After every save the package is reloaded for the new ETag. 412 = changed by someone else, 428 = version missing.
- Reset to default calls `POST /reset`, when the server allows `reset`.
- Switching file with unsaved edits asks through `window.confirm`; Cancel opens a discard dialog. Leaving through the sidebar is not guarded.
- Without `Schema.Manage` only part of the editor is read-only (CG-05).

Saving fields:
1. `validateSchemaFields`; every problem is listed with its path.
2. `POST /schema/impact` previews the change. With changes, `SchemaChangeDialog` lists fields, rules, destinations and documents under review. If the preview fails, saving goes on without it.
3. `PUT /schema`. The answer's `X-Destinations-Updated` and `X-Documents-Reprocessing` headers feed the message; a CORS setup that hides them leaves the counts empty.
4. 409 `BreakingChange` opens a second confirmation, which resends with `X-Confirm-Breaking-Changes: true`.
5. Documents sent back are polled every 4 s until none is left.

Fields keep extra properties they arrive with, including the server's permanent id. That id is how the server tells a rename from a removal, so do not drop unknown properties when editing or translating.

## Field model

- Types: string, number, date, boolean, object (shown as Group), table. `integer`, `decimal`, `money` and `currency` load as number; `address`, `array` and `enum` as string. Saving writes the new type.
- New fields: the four simple types and Table. Group is offered only where a field already is a group.
- Three levels at most. A table's columns are simple fields. A table or group needs at least one child.
- Names: `^[a-zA-Z_][a-zA-Z0-9_]*$`, unique per level ignoring case. Display name up to 100 characters, generated from the name when empty.
- Confidence threshold: whole number 50 to 100, or empty for the review default. An empty one is never filled in on save, because that would change what goes to review.
- Sensitive marks a value for AI masking (C-ADMIN). Saved only when true; not on tables and groups.
- Field Aliases are `keywords` in the client and `hints` on the server, one per hint. An older `description` or `hint` is read as aliases and then dropped.
- "Multiple items" no longer exists; `multipleItems`, `pattern` and `allowedValues` are removed from a field on save.
- `displayOrder` is renumbered by position at every level.

## Classifier

- `classificationFields [{fieldName, enabled}]`, without weights. With nothing saved, every field is on; afterwards a new field starts off. When none is enabled, the first is switched on.
- `minimumMatchScore` 50 to 100, default 70. `autoAssignSchema` is kept but has no control. `neverSendToAi` excludes the type from AI.
- Keywords can be edited. `regexPatterns` and `examplePhrases` are kept in the file but have no visual editor; use the JSON view. Their validation (`validateAdvancedRules`) is not called on save.

# Overview

The client shows server-persisted classification and schema metadata (document type, classification confidence, schema name, schema version, lifecycle status) on every document screen. It never classifies, resolves a schema, validates or computes lifecycle state. Schema package administration is specified but BLOCKED: the server has an in-process package foundation (factory, validator, system library) but no registry, persistence or package API.

Governance clarification: system packages remain platform-owned and are governed by server-side authorization. Client authoring experiences may permit editing and save workflows for system packages; the client must not disable editing solely because `SchemaSource = System`. Archived packages are read-only in the client and must not be modified.

# Business Context

- The server persists metadata once during processing (S005R FR-5, FR-7) and exposes it on existing DTOs (FR-12).
- Today the client guesses type and schema from file format and defaults to `Invoice` / `Invoice Processing`. That is wrong once the server supplies real values.

# Goals

- One typed metadata model and one formatter used by Repository, Review Queue, Review Workspace, Viewer and History.
- Display exactly what the server sent, with fixed placeholders for missing values.

# Non Goals

- Classification, schema resolution, validation, routing or lifecycle calculation on the client.
- Schema administration screens, package registry, package CRUD, import, export, custom document types, package status lifecycle (all BLOCKED, see Dependencies).
- Any change to navigation, routes, filters, sorting, paging or review workflows.

# Architecture Constraints

- **AC-1:** The server is the source of truth. Client sends and displays; it never infers.
- **AC-2:** Metadata display logic exists once (the formatter). No per-screen copies.
- **AC-3:** Reuse existing state management. No parallel metadata store, shadow model or cache layer.
- **AC-4:** Reuse existing Syncfusion controls and the existing loading experience.
- **AC-5:** Server confidence is 0.0 to 1.0. The formatter converts to percent for display only and never changes the stored value.

# Client Requirements

## R1 Metadata Model
- F1 A typed model for `documentType`, `classificationConfidence`, `schemaName`, `schemaVersion`, `lifecycleStatus`, holding only server-supplied values. Each field may be null; null means not yet assigned (Uploaded or Processing documents).
- F2 `lifecycleStatus` accepts the seven server values (Uploaded, Processing, Ready, ReviewRequired, Completed, Failed, Archived). An unknown value is kept as received.
- **Acceptance:** the model rejects no server value and invents none. Source: client-specification sections 14.1, 15.5.

## R2 Metadata Formatter
- F1 One formatter for the five fields, the only place that decides display text.
- F2 Missing `documentType` shows `—`. Missing `schemaName` shows `—`. Missing `schemaVersion` shows `—`. Missing `classificationConfidence` shows `Not Available`.
- F3 Confidence is shown as `round(value * 100)` followed by `%`: 0.00 shows `0%`, 0.25 `25%`, 0.50 `50%`, 0.62 `62%`, 1.00 `100%`.
- F4 Missing means null, undefined or an empty or whitespace-only string. `0` and the string `Unknown` are real values and are never treated as missing.
- F5 The formatter has no lookup table, no defaults other than the placeholders, no file-format filtering and no name guessing. `Unknown` is shown as `Unknown`. File-format strings such as `PDFDocument` are shown as received, not hidden or replaced.
- F6 Output is plain text and accessible: placeholders read as text, and a percent is announced as a percent.
- **Acceptance:** all rows of client-specification section 15.4 hold; confidence 0.62 displays 62%. Source: sections 15.2, 15.4.

## R3 Remove Client Inference
- F1 Remove `SCHEMA_BY_TYPE`, schema name guessing, document type guessing, file-format based mapping and the `Invoice` / `Invoice Processing` defaults from `src/modules/document-repository/documentMetadata.ts` and from any equivalent location.
- F2 Existing callers (Repository, Review Queue mappers) use the formatter instead.
- F3 Existing Repository and Review Queue behavior, layout, filters, sorting and paging stay unchanged apart from the displayed metadata text.
- **Acceptance:** no client code derives type or schema; existing Repository and Review Queue tests pass. Source: section 2 (impact assessment), section 19.

## R4 Schema Package Administration (historic: was BLOCKED, since built as described in R5, R6 and Current Implementation)
- F1 Schema Catalog, Package Workspace, designers, creation, import, export, enable and disable, as in client-specification sections 5 to 13.
- **Acceptance:** none now. Each item is BLOCKED until its server dependency exists (Dependencies). The client must not assume a package registry, persistence or CRUD API.

## R5 Admin Schemas Tab Corrections (Schema.md)
The server package registry and its database store now exist, so these items are built against the real API.
- R5.1 Access: Schema Designers open Admin and see only its Schemas tab. Users, Roles and Audit are Tenant Administrator only (S-010-IMPL `canAccess`, unchanged).
- R5.2 Create New Schema: Schema Name (required, unique, 100 characters at most) and Document Category (required). No Description, Business Area or Tags. The schema then opens in the designer. The server sets the status (active since TASK-0009).
- R5.3 Duplicate Existing Schema: the source information card shows name, category, business area, version, field count and rule count. The name defaults to `<source> - Copy`. The description typed by the user is saved on the copy. The copy is Inactive and opens in the designer.
- R5.4 Import Package: the Validation Summary rows show `—` until a package is validated. Messages do not show implementation file names. The schema always arrives Inactive, whatever the file says; a person activates it before documents use it.
- R5.7 The row action menu is never empty. While a schema is inactive, Duplicate and Export stay listed but disabled.
- R5.8 The prebuilt Document Classifier (document type Unknown) is the fallback for unmatched documents. It can be activated without a keyword, pattern or rule. Every other schema still needs one.
- R5.6 Popups in the Schemas tab (create, edit, delete, status change, import) close by themselves after 3 seconds. A "saved" message in the designer also closes after 3 seconds; errors and warnings stay until the user acts.
- R5.5 (replaced: the designer has two files, `schema.json` and `classifier.json`, in a file list) Designer tabs: General, Fields, Classification, Validation, Settings. No file tree or file names. General shows the stored details. Settings holds the export mapping. Workflow, Testing and Versions are not shown: Workflow and Versions have no feature yet, and test runs are not available from the designer (product decision, 2026-11-30; replaces the eight tabs in Schema.md).
- R5.6 Inactive schemas can be opened and edited, because new and duplicated schemas start Inactive. Duplicate and Export stay locked until the schema is activated.
- **Acceptance:** client tests in `catalog/tests`, `import/components` and `workspace/tests`; server integration tests `Create_Blank_Package_Is_Always_Inactive_And_Can_Be_Activated` and `Duplicate_Keeps_The_Requested_Name_And_Description`.

## R6 Tables, Groups and Multiple Items in the Schema Editor
Follows server FR-7D.1 and the ABBYY Vantage field model.
- F1 The schema grid is a tree. A Table row lists its columns, and a Group row its fields, as indented rows beneath it; columns never appear as top-level rows. Tables and groups start expanded and can be collapsed and expanded.
- F2 (removed from the product) The grid has a "Multiple Items" column ("Allow multiple items"). It is enabled for simple fields and groups and disabled, with an explanation, for tables and table columns.
- F3 Column type choices are simple types only (String, Number, Date, Boolean). Top-level fields and group members can also be Table. `object` is labelled "Group" and offered only on a field that already is one. Currency, Address and Array load as Number, String and String.
- F4 Each Table row has "Add column" and each Group row "Add field"; every row has move up, move down and Delete. Nested rows are labelled by dotted path, for example `Name of LineItems.Quantity`.
- F5 The Add Field dialog has "Allow multiple items" where allowed, and a Columns (table) or Fields (group) list when the type is Table or Group. A new table starts with columns suggested by its name (line items, transactions) or one `Column1`. Names typed for a column never turn it into a table.
- F6 Changing a Table or Group to a simple type asks for confirmation before its columns or fields are removed. Changing a field to Table or Group gives it a starting column or field.
- F7 Before save the client checks the FR-7D.1 rules and shows every problem with its dotted path; the server repeats the checks. Display order is renumbered by position at every level on save.
- F8 The API translator converts `type`/`hint` to `dataType`/`hints` at every level and back.
- F9 Every field name and display name is readable in full in its box, whatever its length, and the type and the aliases keep a readable width. When the columns need more room than the page has, the table scrolls sideways; the page does not.
- **Acceptance:** `SchemaTableColumns.test.tsx` and `schemaFieldStructure.test.ts` pass, and the existing schema editor tests pass with the new "Multiple Items" header.

## R7 Validation Rules and Export Mapping on Nested Fields (ABBYY Vantage)

The screens in F1, F2 and F4 are not reachable in the current build. `validationRuleTranslator.ts` still converts stored rules when a package loads. F5 applies.

Follows server FR-7D.6.
- F1 The Validation page lists a row for every field a rule can target, by path: top-level fields, table columns and group members, labelled with their parents ("Line Items › Amount").
- F2 A number or currency table column has a Column Total setting: None, or "Equals" a single-value number or currency field outside tables and repeating groups. Save rejects any other total field.
- F3 Saved rules use the server engine's own types and parameters, so every type runs: list (`values`), date, length (`value`), number bounds or a number-only check, a confidence-only marker, and `columnSum` (`totalField`, `tolerance` 0.01). The confidence threshold is sent on the field's first rule. Rule ids use letters, numbers, `_` and `-` only.
- F4 The Export mapping page (Destination mapping) offers every top-level field (tables, lists and groups map whole) and members of non-repeating groups by path, in the server's order.
- F5 The review screen matches a rule error to a field by schema path and row when the server sends them, so a column error marks only its row.
- **Acceptance:** `nestedRules.test.tsx`, `validationRuleTranslator.test.ts` and the review form tests pass.

# Server Requirements (Client Assumptions Only)

- **SR-1** Metadata fields on Repository, Review Queue and Review Workspace, and Viewer DTOs are as in S005R FR-12 (additive, camelCase). Confidence is 0.0 to 1.0.
- **SR-2** Server statuses are the seven `DocumentStatus` names (S005R FR-1).
- **SR-3** History event types are `ClassificationCompleted`, `ClassificationFailed`, `SchemaAssigned`, `ClassificationOverridden` and optionally `DocumentStatusChanged` (S005R FR-10).
- **SR-4** Implemented on the server but not exposed to the client: `ISchemaPackageSource`, `SystemSchemaPackageLibrary`, `ISchemaPackageValidator`, `SchemaPackageValidator`, `ISchemaPackageFactory`, `SchemaPackageFactory`.

# Dependencies

| ID | Dependency | Type | Blocking |
|---|---|---|---|
| S-005R-DEP-001 | Server release that persists metadata (S005R WP002, WP004, WP007 to WP009) | Server release | WP-S005R-01 to 06 ship with it. Client work may start earlier. |
| S-005R-DEP-002 | Package registry, persistence, CRUD, import and export APIs | Server specification (none exists) | Blocks WP-S005R-07 to 17, 19, 20, 22, 23 |
| S-005R-DEP-003 | Custom document type support (vocabulary expansion or dynamic registration) | Server specification | Blocks WP-S005R-18 |
| S-005R-DEP-004 | Package status beyond `Enabled` | Server specification | Blocks WP-S005R-24 |

# Work Package References

`openspec/specs/schema-management/S-005R/workpackages/`, WP-S005R-01 to 24. Order: WP-01 first, then WP-02 to 06 (parallel). WP-07 to 24 stay BLOCKED. Index with server dependency table: `workpackages/README.md`.

# Acceptance Criteria

- **AC-8.1** Formatter returns `—` for missing type, schema and version, `Not Available` for missing confidence.
- **AC-8.2** Formatter never returns a value the input did not contain.
- **AC-8.3** Confidence 0.62 displays 62%; 0 displays `0%`; `Unknown` displays `Unknown`.
- **AC-8.4** Client inference and `Invoice` defaults are gone.
- **AC-8.5** Existing Repository and Review Queue tests pass. Build, type check, lint and the full test suite pass, with `NOT RUN` never recorded as `PASS`.
- **AC-8.6** No navigation, route, filter, sort, paging or layout regression.

# Implementation Constraints

- **IC-1** Branch `IDP-<ID>`, commit `<ID>: <summary>`, PR per `.agent/pr-templates/`.
- **IC-2** Minimal diff. No formatting sweeps. Test first.
- **IC-3** Do not implement WP-S005R-02 to 06 or any schema administration in WP-S005R-01.
- **IC-4** Never expose `null`, `undefined` or an empty string to users.

# Architecture Decisions

- **D-1** Placeholders replace the client defaults. Product approval of this visible change is pending (client-specification section 23, open decision).
- **D-2** Confidence conversion lives only in the formatter (client-specification section 15.3).

# Backlog References

None yet.

# Implementation Plan References

- `openspec/specs/schema-management/S-005R/planning.md`
- `openspec/specs/schema-management/S-005R/alignment-report.md`

# Traceability References

| Leaf section | Source (client-specification.md) |
|---|---|
| R1 | 14.1, 15.5 |
| R2 | 15.2, 15.3, 15.4 |
| R3 | 2, 19 |
| R4, Dependencies | 1.5, 23 |

# Rule severity (FR-7D.7)

The rule editors are hidden in the current build (`SchemaRulesSection` is commented out as Phase 2). Stored rules are left as they are and still run on the server.

- Every field validation rule and every schema expression rule has a Severity: Error (default; blocks approval in review unless overridden) or Warning (shown in review, never blocks). It is saved as `severity` on the rule.
- The Validation tab no longer has a per-rule Confidence Threshold column. The field's own confidence threshold on the Schema tab is the only confidence setting. An older package keeps its stored rule value, which the server ignores.
- A Date rule's Past Date or Future Date choice is sent to the server as `mode: past` or `mode: future`.
- An expression rule is saved as `{ id, type, severity: 'Error' | 'Warning', expression, message }`. Older rules saved with `reviewerMessage` are converted when the schema is saved. Saving is blocked, with a clear reason, when a rule ID does not start with a letter or uses anything other than letters, numbers, `-` and `_`, or when the reviewer message is empty. The ID hint shows under the field while typing.

# Implementation Log

| Task | Date | Change |
|---|---|---|
| T-273473 | 2026-11-26 | R5 (Schema.md): Admin Schemas tab only for Schema Designers; create always Inactive; duplicate keeps description and shows category and business area; import summary placeholders and no file names; eight designer tabs without file names; inactive schemas editable. |
| T-273473 | 2026-11-27 | Rebuilt on DBProvider (S-010-IMPL kept as is). Schema tab fixes carried over; Schemas tab popups close after 3 seconds. |
| T-273473 | 2026-11-29 | Server fixes from bold-idp-server 4feb10cf carried to DBProvider: ETag exposed to the browser (designer saves), active schemas can be deleted, activating a schema replaces the active one of the same type, exported prebuilt packages can be imported. Checked every Schema.md operation in a browser. |
| TASK-0009 | 2026-12-01 | Several active schemas per document type (activation no longer deactivates others); new and duplicated schemas start active; Business Area and the inactive banners removed; document type filter in the catalog; field-name-based classification and matched-schema lookup (server). |
| T-273473 | 2026-11-30 | Removed the Workflow, Testing and Versions tabs; row menu never empty (Duplicate and Export disabled while inactive); Document Classifier can be activated again. |
| IDP-1001 | 2026-12-01 | R6: tree grid with nested table columns and group fields, Multiple Items column, Add column / Add field, move up/down, Add Field dialog with Allow multiple items and Columns/Fields list, nested validation and translation, tests (gates: see PR) |
| IDP-1003 | 2026-12-01 | R6 rule F7: nesting limited to 3 levels and a repeating group inside a group cannot hold tables, repeating groups or multiple-items fields (ABBYY), matching server FR-7D.1 (gates: see PR) |
| IDP-1007 | 2026-12-01 | R7: nested validation rows and mapping fields by path, Column Total rule, translator fixed to the engine's rule shapes (list, date, length, number, confidence, column total), review issues matched by path and row |
| T-keywords | 2026-12-02 | Description replaced by Keywords: a list per field/column (chips, input and Add button; Enter also adds; blanks and repeats ignored). Saved as one server hint per keyword; an old single hint such as "Qty, Quantity" is read as two keywords. Server mapping uses the keywords unchanged. tsc clean, 195 schema-management tests pass. |
| T-breaking | 2026-12-02 | Saving the schema with a removed, renamed or retyped field now shows a confirmation list (server 409 BreakingChange); "Save anyway" resends with X-Confirm-Breaking-Changes. New database destinations default to creating missing columns. tsc clean, editor and destination tests pass. |
| IDP-RULES | 2026-12-03 | FR-7D.7: severity selector on field rules and expression rules; rule-level confidence column removed (field threshold only); date Past/Future sent to the server. tsc clean; translator tests updated and a severity test added; full vitest 1226/1227 (the one failure, `inputResizeGuard.test.tsx`, also fails on the base commit); `npm run build` PASS; lint NOT RUN (no ESLint config in the repo for ESLint 10) |
| IDP-RULES | 2026-12-03 | Fix: new rules failed to save (422 "message is required", "Rule id is invalid") because the editor wrote `reviewerMessage` and lowercase severity, and did not check the ID format. Rules are now saved in the server shape, older rules are converted, and ID and message are checked before saving | Editor tests updated, 2 added (invalid ID and missing message blocked; old rule converted) |
| BUG-0019 (AB#571680) | 2026-12-17 | Add Field dialog: Display Name input per table column/group field (optional, falls back to generated name, max 100); dialog widened to 1100 px; Cancel/Add right-aligned. |
| SPEC-REVIEW | 2026-12-22 | Docs only: Current Implementation section added from the code at 6f0fd84; status, R4, R5.2, R5.5, R6 F2 and F3, R7 and rule severity corrected in place. Tests NOT RUN. |
| 0001 | 2026-12-22 | Schema change dialog: when a renamed field has a column in a table Bold IDP manages, a checkbox per destination offers to rename the column too (off by default; sent as `renameColumns=<destination id>`). A column that could not be renamed is reported after saving. |
| 0001 | 2026-12-22 | Schema designer: field names and display names are shown in full and the table scrolls sideways (names were cut off in boxes about 30 pixels wide). |
| 0001 | 2026-12-23 | Imported schemas arrive Inactive again, as the API contract says; the import message says how to activate them (`PackageImportShell.test.tsx`, server test `Exported_Package_Validates_And_Imports_As_An_Imported_Package_With_A_New_Id`). |
| 0001 | 2026-12-23 | Leaving the schema editor with unsaved changes asks first through the side menu, the browser's Back and Forward buttons, and reload or close, not only through the editor's own buttons (`SchemaDesigner.leave.test.tsx`). |
