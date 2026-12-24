# Multi-Role Access (client)

Spec format: leaf-v3
Specification ID: S-MR
Domain: identity
Repository: client (server counterpart: bold-idp-server `openspec/specs/identity/spec.md`)
Work item: IDP-273473
Status: IN PROGRESS

One user can hold several roles. The client shows menus, pages and buttons only from the permissions and schema scopes that the server sends. It never works out access from role names.

Source: Multi-Role User Management – Refined Requirements v1.1 (FR-005, FR-006, FR-009, FR-010, FR-012). The open decisions use the recommendations in that document.

## Requirements

- **C-1** `canAccess` uses only `user.permissions`. Role-name fallbacks are removed for server sessions. Monitor and Analytics need `Analytics.Read`, Integrations need `Integrations.Read`, Schemas need `Schema.Read`, and Admin needs the admin permissions.
- **C-2** Every signed-in route has a guard: upload needs `Documents.Upload`, classification needs `Documents.Classify`, document review needs `Review.Read`, and the processing pages need the document upload permission. A signed-in user without the permission sees the Unauthorized page and stays signed in.
- **C-3** Buttons check the Manage permission: Integrations create/edit/delete need `Integrations.Manage`, schema edit needs `Schema.Manage`, upload needs `Documents.Upload`, and classification override needs `Documents.Classify`.
- **C-4** The client re-reads `GET /auth/session` when the window regains focus, every 5 minutes while signed in, after any 403, and after an admin saves their own user. Menus update without a reload, and a page whose access was removed shows Unauthorized.
- **C-6** The session carries `permissionScopes` (`{ [permission]: { allSchemas, schemaIds } }`). The store keeps it, and the Users list flags a scoped role that has no schemas left as "No schemas".
- No duplicate menu entries when two roles grant the same permission.

Behaviour notes (273473):

- Offline mock users have no permission list. They use a mock role-to-permission map that mirrors the server. Server sessions use only `user.permissions`.
- `/documents/:id/classification` needs `Documents.Classify`; every `/processing/*` page (including the processing classification viewer) needs `Documents.Upload`.
- Integrations create/edit/delete buttons are hidden without `Integrations.Manage`. Sync, Start, Pause and Resume are not checked. The classification override is disabled without `Documents.Classify`.
- C-3 is only partly met for schemas: without `Schema.Manage` the JSON view and the classifier are read-only, but the field grid, Add Field, Delete and Save changes stay active, and so do New Schema and Import Package (CG-05 in `openspec/architecture/Client-Known-Gaps.md`). The server refuses the save.
- Exceptions to C-1: the Home blocks KPIs, Upload and Documents per day test role names (S-011).
- Section to permission table and guards: C-FOUNDATION section 3.
- Session reads run one at a time. A 403 from `/auth/*` does not trigger a re-read.
- The Users list shows such a role as "<Role> (No schemas)". The edit dialog has no schema selection and saves every role with all schemas (CG-04), so a scope is lost when the user is edited.
- `permissionScopes` is stored but no screen filters by it; the server applies the scope.

# Implementation Log

| Task | Scope | Notes |
|---|---|---|
| 273473 | C-1, C-2, C-3, C-4, C-6 | Permission-only `canAccess`; route guards for upload, document review, classification and processing; Manage button checks; session re-read on focus, every 5 minutes, after 403 and after saving own user; `permissionScopes` stored; "No schemas" flag. C-5 and C-7 not done. |
| SPEC-REVIEW | docs only, 2026-12-22 | Behaviour notes checked against the code at 6f0fd84: partial C-3 for schemas, scope loss in the user dialog, exceptions to C-1. Tests NOT RUN. |
