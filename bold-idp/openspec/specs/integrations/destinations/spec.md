# Destinations and Environment Variables

Spec format: leaf-v3
Specification ID: C-DESTINATIONS
Domain: integrations
Repository: client
Status: AS-BUILT (product approval of the leaf is pending)

Where approved results are sent, how fields are mapped, and the secrets those connections refer to. Delivery status and retry are S-009B. Navigation and source health are S-009. The database child-table model in S-009 ("Database destination child tables") is older than the current editor; section 4 here is current.

## 1. Files

| Concern | Path (under `src/modules/integrations/`) |
|---|---|
| List page | `destinations/DestinationsPage.tsx` |
| List, create, update, delete calls | `hooks/useIntegrationDestinations.ts` |
| Wizard | `destinations/DestinationWizard.tsx` |
| Test, sample, preview, database calls | `destinations/destinationsApi.ts` |
| Configuration shape and validation | `destinations/destinationConfig.ts` |
| REST and SFTP field mapping | `destinations/payloadMapping.ts`, `FieldMapping.tsx` |
| Database tables | `destinations/databaseTables.ts`, `DatabaseMapping.tsx` |
| Schema names and fields | `hooks/useSchemaOptions.ts` |
| Environment variables | `environment/` |

`components/IntegrationDestinationForm.tsx`, `IntegrationDestinationsTab.tsx`, `ConnectorConfigDialog.tsx` and `connectorCatalog.ts` are an older version that no route shows.

## 2. List page

Route `/integrations/destinations`. Kinds and server types: REST API = `RESTWebhook`, Database = `SqlDatabase`, SFTP = `SFTP`. Destinations of any other type are hidden.

| Action | Call | Permission check in the client |
|---|---|---|
| Add, Edit | `POST` / `PUT /integrations/destinations[/{id}]` | `Integrations.Manage` |
| Pause, Resume | `PUT` with `isEnabled` and `version` | none (CG-20) |
| Delete | `DELETE` | `Integrations.Manage`; no confirmation (CG-20) |

- These calls use raw `fetch` without the bearer token and without 401 handling (CG-01). `destinationsApi.ts` uses `requestJson` and does send it. Move the hook to `requestJson` before other work here.
- `version` is sent on every update for the server's concurrency check. A 409 shows only the server's `error` text; ProblemDetails `detail` is not read by this hook.
- Saved body: `authMethod` fixed per kind, `credentialRef: 'EnvironmentVariable'`, `credentialPath: cfg.secret`, `configurationJson`, `deliveryMode: 'OnApproval'`.
- There is no polling. Deliveries wait while a destination is paused and go out on resume (page text; server behaviour).

## 3. Wizard

Steps: REST API = Connection & Format, Field Mapping, Payload Preview. Database = Connection, Field Mapping. SFTP = Connection, File Format & Naming, Field Mapping, File Preview. Every step can be opened at any time. Save stays disabled, with the first problem shown, until `validate()` and the mapping checks pass. A passing connection test is not required.

Configuration is a flat `Record<string, string>`. Booleans are `'true'` and `'false'`; nested data is JSON text (`schemaMappings`, `childTables`, `columnMap`, `fieldMappings`, `excludedFields`).

| Kind | Options | Required by the client |
|---|---|---|
| REST API | JSON or XML; POST only; Bearer Token, API Key (sent as `X-API-Key`), Basic Auth, OAuth 2.0 client credentials | URL; for OAuth the token URL and client id |
| Database | SQL Server or PostgreSQL; SQL or Windows sign-in (SQL Server only); trust server certificate | server, database |
| SFTP | SSH key, password, key with passphrase; JSON, XML, CSV, Excel; naming pattern; original PDF as a companion | host, user, target directory |

- Labels mark tokens, passwords and key files with `*`, but `validate()` does not check them. A missing secret appears only in the connection test or a delivery.
- `http://` endpoints and a trusted certificate are allowed, with a note.
- Secrets: "Saved secret" stores `env:NAME`. "Type or paste" puts the raw value in the configuration, so it is sent inside `configurationJson` and again as `credentialPath`; Basic Auth also keeps `basicPass`, and SFTP keeps the private key text. The Database step offers saved secrets only (CG-21).
- Test Connection: `POST /integrations/destinations/test` with the unsaved configuration. `sendSampleToDestination` (`/sample`) and a "send sample" button exist in the code, but no step renders the button.

Preview uses the newest approved document of the chosen schema (`GET /preview-documents`), else sample data. The server currently returns an empty list, so only sample data is shown (CG-31). `applyFieldMapping` and the renderers copy the server's `PayloadFieldMapper` and `StructuredPayload`; change both sides together.

Field mapping (REST, SFTP): stored per schema under `fieldMappings`, keyed by dotted path. A rule has `name` and `exclude` only; an old `format` is ignored. A field without a rule is sent unchanged. Two fields given the same name become `name` and `name_2`.

## 4. Database mapping

One connection holds one mapping per document schema (`schemaMappings[schema]`): `table`, `columnMap`, `excludedFields`, `linkField`, `childTables`, `expectExisting`. Opening a schema stores its default table name at once, so what is shown is what is saved.

Each table has a state, read with `POST /database/inspect` 600 ms after the last change:

| State | Meaning | Behaviour |
|---|---|---|
| new | does not exist | created on the first export |
| managed | created by Bold IDP, or handed over to it | missing columns are added |
| existing | someone else's | only chosen columns are written; never altered |
| unknown | not checked | shown as such |

- `expectExisting` is stored for an existing table, so an export stops rather than re-creating a table that disappeared.
- Blank column name: a new or managed table uses the field name made safe; an existing table does not get that field.
- Names: `^[A-Za-z_][A-Za-z0-9_]{0,63}$`. `IdpDocumentId` and `IdpRowNumber` are reserved. Two fields may not share a column; saving is blocked.
- Every schema table, also inside a group, gets its own child table, default `<Main>_<Path>`. An empty table name skips it. Rows link to the document by `IdpDocumentId`; the key column is needed only for someone else's table. Renaming the main table renames child tables that still follow its name.
- Structure changes (`manage`, `renameTable`, `renameColumn`) are collected as pending, can be switched off one by one, and are sent as `databaseChanges` with the save.
- `normalizeDatabaseConfig` and `resolveLegacyCreate` convert the older "create" and "existing" modes when a destination is opened. Keep them while old configurations exist.
- Single values inside a group are not offered as main-table columns (`splitSchemaFields` takes top-level simple fields and tables only).

`useSchemaOptions` reads the first 100 schemas. Later ones cannot be mapped.

## 5. Environment variables

Route `/integrations/environment-variables`; `GET`, `POST`, `PUT`, `DELETE /integrations/environment-variables[/{id}]`.

- Name: `^[A-Z][A-Z0-9_]*$`, unique ignoring case, fixed after creation. Value required on create; blank on edit keeps the current one. Values are never returned.
- Referenced as `env:NAME` in destinations, email (IMAP password), SFTP sources and AI settings.
- Delete warns that connectors will fail. The client does not check for references; IC-6 in S-009 expects the server to refuse.
- Create, Edit and Delete need `Integrations.Manage`.

## Acceptance Criteria

- AC-1 The preview equals the payload sent, for the same document and mapping.
- AC-2 No export alters a table in state existing.
- AC-3 Opening and saving an older configuration without changes keeps its delivery result.
- AC-4 Values of environment variables are never displayed.

Tests: `src/modules/integrations/destinations/*.test.ts*`, `environment/*.test.tsx`. No test covers the request headers of `useIntegrationDestinations`.

# Implementation Log

| Date | Task | Work item | Type | What changed | Sections updated |
|---|---|---|---|---|---|
| 2026-12-22 | SPEC-REVIEW | not assigned | docs | First version, written from the source at commit 6f0fd84. No code change. Tests NOT RUN | All |
