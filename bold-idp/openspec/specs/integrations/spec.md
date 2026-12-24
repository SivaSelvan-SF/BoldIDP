# S-009 Integrations — Specification (leaf)

The spec id S-009 (Integrations) is the one reserved in `.agent/templates/SPECIFICATION-OWNERSHIP-REFERENCE.md`.

Spec format: leaf-v3
Specification ID: S-009
Domain: integrations
Repository: client and server (the contract is shared; this repository implements the client)
Status: PARTLY IMPLEMENTED (see Current Implementation)
Planning status: the client was built through the child leaves S-009B to S-009F and C-DESTINATIONS, not through CLIENTPKG-012 to CLIENTPKG-016 as written

This leaf is the citable spec required by the Context Gate (`GATE SPEC: leaf-v3`) and by the task template (`openspec/specs/integrations/spec.md — <requirement line>`). It cites, and does not replace, the documents in `docs/integrations/`. On conflict the precedence in `docs/integrations/Integrations-Reconciliation-Register.md` applies.

---

# Current Implementation (read this first)

What the client does at commit 6f0fd84. The requirements below describe the full target; this section says what exists.

| Area | Leaf | Folder (under `src/modules/integrations/`) |
|---|---|---|
| All sources (health overview), layout, side navigation | this leaf | `overview/`, `components/`, `pages/` |
| Email | S-009C | `email/` |
| Watched folders | S-009D | `folders/` |
| SFTP sources | S-009F | `sftp/` |
| REST API sources | S-009E | `api-sources/` |
| Destinations, mapping, environment variables | C-DESTINATIONS | `destinations/`, `environment/` |
| Deliveries, export status, retry | S-009B | `deliveries/`, and `src/features/review-workspace/fieldReview/` |

State of the requirements:

| ID | State |
|---|---|
| IC-1 | Replaced: one layout with side navigation and one route per page, no tabs |
| IC-2, AC-3 | Not built as written. Every connector has its own form and rules file; there is no catalogue-driven form. A new connector needs client code |
| IC-3 | Built for email, watched folders, SFTP and REST API. Mobile links are not built. Batch upload is the normal Upload page |
| IC-4 | Built in C-DESTINATIONS and S-009B. There is no force delivery |
| IC-5 | No API clients page. External systems use a REST API source (S-009E), which has its own keys |
| IC-6 | Built, C-DESTINATIONS section 5 |
| IC-7 | Not built |
| IC-8 | Built: Source column and filter on Documents |
| AC-2 | Not met for typed destination secrets (CG-21) |
| AC-4 | Not met by `useIntegrationDestinations` (CG-01) |

Unused leftovers that no route shows: `components/IntegrationSourcesTab.tsx`, `IntegrationDestinationsTab.tsx`, `IntegrationConnectorGrid.tsx`, `ConnectorConfigDialog.tsx`, `OneDriveConfigModal.tsx`, `connectorCatalog.ts`, `email/EmailInboxPage.tsx`, `email/EmailSetupWizard.tsx`, `email/EmailActivityTab.tsx`, `email/emailIntakeApi.ts`, `hooks/useIntegrationSources.ts`, `pages/IntegrationsPreview.tsx`, `services/oneDrive*`.

Rules every source page follows:
- Lists poll every 30 s. Query keys start with `email-sources`, `folder-sources`, `sftp-sources` or `api-sources`.
- Edit and Delete need `Integrations.Manage`. Sync, Start, Pause and Resume are not checked in the client (CG-20).
- One main action per row, the rest in a menu (`components/SourceRowActions.tsx`). Delete asks for confirmation, without typing the name.
- Activity: email reads `/email-sources/activity`; watched folders and SFTP filter their rows out of the shared `/source-activity`.
- Client rules live in `*Rules.ts` and mirror the server. Change both sides together.

# Overview

Integrations makes Bold IDP a two-way document platform. Documents enter through 11 input connectors (3 user channels, 8 storage platforms) and REST API submission by API clients. Approved results leave through 5 output connectors. Every connector shares one configuration, credential, health, delivery and audit model. The Integrations module in the client (`/integrations`, SCR-013) administers Sources, Destinations, API clients and Environment variables; a public mobile upload page (SCR-020) accepts documents through an issued link.

# Sources (open one leaf per task)

| Need | Open |
|---|---|
| Requirement IDs `SRC-*`, `DST-*`, `CFG-*`, `TEN-*`, `REL-*`, `PIPE-*`, `NFR-*`, `UI-*` | `docs/integrations/REQ-INTEGRATIONS-001-Requirements.md` |
| Routes, DTOs, statuses, errors, events, mapping, security controls `GAP-SEC-*` | `docs/integrations/Integrations-API-Contract.md` |
| Per-connector fields, credentials, cursors, test checks | `docs/integrations/Integrations-Connector-Config-Schemas.md` |
| Which statement wins; open decisions `INT-D01…D18` | `docs/integrations/Integrations-Reconciliation-Register.md` |
| Server tasks `T-101…T-305`, task card format, definition of done | `docs/integrations/REQ-INTEGRATIONS-001-TF-Task-Format.md`, `docs/integrations/server-work-packages/WP-012-integration-framework.md`, `WP-013-integration-connectors.md` |
| Client packages | `docs/work-packages/CLIENTPKG-012` … `CLIENTPKG-016` |
| Completeness rules for implementers | `docs/integrations/Implementation-Completeness-Contract.md` |

# Architecture Constraints

- **AC-1:** Additive only. No existing route, request or response shape changes (`PIPE-06`, `NFR-12`). `POST /api/v1/documents/upload` keeps its bare response.
- **AC-2:** Secrets are write-only. No secret, token or link URL is stored client-side or rendered after its one-time panel is dismissed (`CFG-06`, `UI-07`, `GAP-SEC-08`).
- **AC-3:** The client connector forms are rendered from the server catalogue schema (contract §3.1). A new connector requires no client code (`NFR-11`).
- **AC-4:** Every client call goes through the shared `apiClient` helpers with bearer authorization added once (CLIENTPKG-012).
- **AC-5:** Tenant isolation and authorization are server-enforced; the client hides controls but never relies on hiding.
- **AC-6:** Light and dark themes through existing tokens only; no new hex values (`UI-02`, `UI-03`, `UI-08`).

# Client Requirements

| ID | Requirement | Package |
|---|---|---|
| IC-1 | `/integrations` renders four tabs and replaces the placeholder | CLIENTPKG-012 |
| IC-2 | Schema-driven connector form, status pill, confirm dialog, one-time secret panel, copy table, permission gating | CLIENTPKG-012 |
| IC-3 | Sources: list, add, edit, test, enable/disable, sync now, sync history, delete; batch upload; mobile link issue/list/revoke | CLIENTPKG-013 |
| IC-4 | Destinations: list, add (with mapping editor), edit, test, enable/disable, delete, deliveries table, retry, force delivery | CLIENTPKG-014 |
| IC-5 | API clients: create, list, edit, rotate, revoke, test; secret shown exactly once | CLIENTPKG-015 |
| IC-6 | Environment variables: create, list, rotate, delete, masked values only, delete blocked while referenced | CLIENTPKG-015 |
| IC-7 | Public mobile upload page, token from URL fragment, upload-only | CLIENTPKG-016 |
| IC-8 | Repository shows and filters by document source; viewer header shows source | CLIENTPKG-006, CLIENTPKG-011 |

## Database destination child tables (ABBYY FlexiCapture database export model)

Superseded in the client by C-DESTINATIONS section 4. Differences: only schema tables get a child table (not groups or multiple-items fields), there is no Item Number Column, no Format per column, and no key is needed for tables that Bold IDP manages. The text below is kept for the server reference.

- The export payload is shaped like the schema (server S005R FR-7D.5): the main table receives the document's single values; each schema table, group and multiple-items field is saved to its own table.
- The field mapping step shows one section per schema table, group and multiple-items field: Table (clear to skip), Key Column, Item Number Column (for a repeating group and the tables, lists and groups inside it), and one column per field, with Format per column for existing tables. One Key Value (document field) select sets the key written to every child table. Main-table fields are the schema's simple, single-value top-level fields.
- Settings are stored in `childTables` of the schema mapping (server S-011 2.2.2.1). Opening a schema stores defaults for every source: table `<MainTable>_<SchemaPath>`, key column from the key field, columns named after the fields, and item number column `<Group>Item`, so a repeating group's rows and its nested rows join on the group item, as in ABBYY.
- Validation: table and column names are identifiers; each child table name differs from the main table and the other child tables; the key column is valid; at least one column is mapped; no column repeats the key or item number column.
- There is no separate Line Items Table section and no `lineItemsTable`, `lineItemsKey`, `lineItemsMap` or `lineItemsFormats` setting.

## Integrations navigation and source health (UX refresh)
- Every `/integrations/*` page sits in one layout with a side navigation: All sources, the enabled source types (Email, Watched folders, SFTP, REST API) with a count badge that turns red when a source of that type needs attention, SharePoint and Cloud storage as disabled Coming soon items, Destinations, Deliveries (when exports are on) and Environment variables. The side navigation replaces the pages' route tabs; below 1100 px it moves above the page. No route, permission or feature flag changes.
- `/integrations` (All sources) keeps the Integrations title and subtitle and shows only Source health: totals (Sources, Working, Need attention, Paused or draft), a Needs attention list with a Review link to the source's page, and a Syncfusion Grid of every source with an Open button. It reads the existing list endpoints with the same query keys and 30 s polling as the source pages, skips channels whose feature flag is off, and is read-only: every change still happens on the source's own page. It is not shown when no query client is present.
- Health mapping: Email and watched folder NeedsAttention, SFTP Error or Warning, and an enabled REST API source with rejected requests in the last 24 hours need attention; Paused or a disabled REST API source is paused; SFTP Draft is draft; everything else is working.
- The email, watched folder and SFTP dialogs keep their fields, labels, rules and messages. After Save with errors they also show one line counting the fields to fix, without repeating the messages. The watched folder dialog notes when a whole drive is chosen (still allowed). The destination wizard notes an http:// endpoint or token URL (still allowed) and explains Trust server certificate when it is on.
- Email source table action buttons wrap inside their cell instead of widening the table.

# Acceptance

Acceptance criteria are the checklists in REQ-INTEGRATIONS-001 §12 plus the per-package acceptance criteria. A package is complete only when the conditions in `docs/integrations/Implementation-Completeness-Contract.md` §3 hold.

# Implementation Log

| Task | Date | Description |
|---|---|---|
| T-002 | 2026-11-23 | S-009-IMPL email sources (S-009C) and watched folders (S-009D) client screens, routing, api clients, and tests. |
| IDP-1002 | 2026-12-01 | Database destination child tables per schema table, group and multiple-items field (ABBYY database export model), legacy line-items carry-over, validation, tests. |
| IDP-1006 | 2026-12-01 | Child tables follow the structured export payload; Item Number Column links nested rows to their parent repeating-group item; legacy Line Items Table section, defaults and validation removed. |
| BUG-0008 | 2026-04-20 | Simplified delete confirmation dialogs for API and SFTP sources by removing the typed resource name confirmation textbox and enabling Delete immediately. |
| IDP-<ID> | 2026-12-15 | Integrations side navigation, Source health overview (Syncfusion Grid and Buttons), additive dialog notes and error count, action column wrap; existing pages, rules and tests unchanged. |
| IDP-<ID> | 2026-12-15 | All sources page: Overview renamed All sources; Sources/Destinations tabs, Sources card, Destinations card and Upload note removed (their links are in the side navigation); SharePoint and Cloud storage shown as Coming soon in the navigation; navigation stays visible on narrow screens. |
| IDP-<ID> | 2026-12-15 | Source tables (Email, Watched folders, SFTP, REST API): icon + name, merged detail columns, one main action (Sync, Resume, Start, Sign in again, Check again, Open) and a Syncfusion menu with Edit, Pause/Resume, View activity (filters the page's activity table; View requests opens the REST API source) and Delete; same actions, rules and permissions. |
| T-SECRET-EXPOSURE | 2026-12-22 | Destination wizard: a saved password, key or passphrase is no longer received from the server. The field is blank with the note "A value is saved. Leave blank to keep it."; save, test, sample and table checks then use the saved one. After the host, URL, port or user name changes the note asks for the value again and the server refuses to use the saved one. The note is not shown after the authentication method changes. |
| SPEC-REVIEW | 2026-12-22 | Docs only: Current Implementation section with folder map and requirement state from the code at 6f0fd84; child-table section marked superseded. Tests NOT RUN. |
| 0001 | 2026-12-22 | Every web call to the Bold IDP API sends the sign-in token. The destination, source, email intake, OneDrive, document content and review workspace calls did not, so with real sign-in the Destinations page could not list, save, delete or test (401). A test now fails if a source file calls `fetch` without it. |
| 0001 | 2026-12-22 | Web upload no longer sends a user ID (it sent a fixed placeholder); the server records the signed-in user. |
| 0001 | 2026-12-22 | AI settings: after the provider or server URL changes, the saved key is no longer offered. The key field asks for it again, and test, model list and save wait until a key is entered or the saved one is removed. |
| 0001 | 2026-12-22 | Destination wizard: when the address or user name of a saved destination changes, its chosen `env:NAME` secret is cleared and must be chosen again (sent as `secretsEnteredAgain`). A sign-in method without its password, key or token shows a warning in the form and after saving; saving is still allowed. Typing the Basic Auth user name no longer drops a chosen secret. |
| 0001 | 2026-12-22 | SFTP destination: the wizard shows the server's host key and a person accepts it before the first save, after a changed host or port, and when the key changed. A key the server recorded by itself shows "Recorded automatically, please confirm" in the list and in the wizard, with a Confirm button. |
| 0001 | 2026-12-22 | Deleting a destination asks for confirmation. The dialog says how many exports wait for it and that they stop, are not sent anywhere else and cannot be retried. |
| 0001 | 2026-12-22 | The Documents list no longer shows blank rows (the grid's cell templates stay the same functions), the Export column is wide enough for its longest label, and the document page shows the export status. |
| 0001 | 2026-12-23 | Admin > AI: the masking text says that names, postal addresses and dates of birth are not masked and are sent to AI as they are. |
