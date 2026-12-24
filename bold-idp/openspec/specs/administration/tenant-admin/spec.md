# Administration: Users, Roles, Audit and AI

Spec format: leaf-v3
Specification ID: C-ADMIN
Domain: administration
Repository: client
Status: AS-BUILT (product approval of the leaf is pending)

The Schemas tab is S-005R. Sign-in and links opened by the user are C-AUTH.

## 1. Page

`/admin`, `src/modules/admin/pages/AdminPage.tsx`. Tabs: Users, Roles, Audit, AI, Schemas. Only allowed tabs are rendered; the first allowed one opens. The selected tab is component state, not in the URL, so a reload returns to the first tab.

| Tab | Permission | Component |
|---|---|---|
| Users, Roles | `Admin.Users.Manage` | `users/UsersPanel`, `users/RolesPanel` |
| Audit | `Admin.Audit.Read` | `users/AuditPanel` |
| AI | `Admin.Ai.Manage` | `ai/AiSettingsPanel` |
| Schemas | `Schema.Read` | `SchemaCatalogPage` |

## 2. Users

API: `users/userAdmin.service.ts`, keys under `['admin', ...]`.

| Action | Call |
|---|---|
| List | `GET /admin/users` (refetched on every window focus) |
| Invite, edit | `POST /admin/users`, `PUT /admin/users/{id}` |
| Delete | `DELETE /admin/users/{id}` |
| Other | `POST /admin/users/{id}/{disable, enable, resend-invitation, invitation-link, reset-password, password-reset-link}` |

- Row buttons come only from the server's `allowedActions` (`Edit`, `Delete`, `Disable`, `Enable`, `ResendInvite`, `ResetPassword`). Do not derive them from status.
- Statuses: Invited, Expired, Accepted, Active, Disabled. Email is editable only while Invited or Expired.
- Delete and Disable ask through `window.confirm`.
- `invitationDelivery` is `Sent`, `NotConfigured` or `Failed`. The user is created in every case; the notice then points to "Copy invite link".
- A new invitation link makes older ones invalid. When the clipboard is blocked, the link is shown in a read-only box and that notice stays. Other notices close after 3 s, errors included.
- Saving your own user asks for a session re-read, so menus change without a reload.
- Field errors use `name`, `email`, `roles`; anything else shows at the top of the dialog.

Schema scope: `UserDialog` has role checkboxes only and always sends `allSchemas: true, schemaIds: []` for each role. The list can still show "(N schemas)" or "(No schemas)" for scopes set elsewhere. Saving such a user widens those roles to all schemas (CG-04). `listSchemaOptions` exists but no screen calls it.

## 3. Roles

A fixed, read-only table written in `RolesPanel.tsx`. It is a hand copy of the server map and is not used for access checks. It has no rows for Analytics or AI, and its footer still says three roles can be limited to selected schemas. When the server map changes, update `RolesPanel`, `rolePermissions.ts` and `testRoleSwitch.ts` together. `testRoleSwitch.ts` gives Tenant Administrator no `Admin.Ai.Manage`, so the AI tab disappears under the test role.

## 4. Audit

`GET /admin/audit-logs?page&pageSize=50&category`. Categories: User, Security, Schema, Permission. Newest first, previous page kept while loading. This is the administration log, not the document history (C-DOCUMENTS) or the review audit (S-004R).

## 5. AI settings

Files: `ai/AiSettingsPanel.tsx`, `ai/aiSettings.service.ts`. API: `GET`/`PUT /ai/settings`, `POST /ai/settings/test`, `POST /ai/settings/models`, `GET /ai/usage?from&to`.

- One switch: AI is used by the server only when its rules are unsure. With it off, connection fields and the Test button are hidden.
- Turning AI on, or saving while it is on, needs a passing test for exactly the values on screen. `connectionSignature` covers provider, URL, deployment, model and key; masking is not part of it. A stored pass counts only when the server says `matchesCurrentSettings`.
- The key is write-only: the box starts empty, empty keeps the saved key, "Remove saved key" sends `clearApiKey: true`. `env:NAME` refers to an environment variable and must match `^env:[A-Z][A-Z0-9_]{0,99}$`.
- Provider options come from the server (`baseUrlEditable`, `requiresDeployment`, `requiresApiKey`, `available`). Changing provider resets URL, deployment and model, but keeps the typed key.
- URL: https, or http for `Custom` only; no query, fragment or credentials; 500 characters. Model: no spaces, 100 characters; optional when a deployment is required.
- "Load models" fills suggestions; any name can be typed. A failure there blocks nothing.
- Masking On replaces values of fields marked Sensitive in the schema (S-005R) before text goes to AI. Any stored value other than Off shows as On.
- Usage covers the last 30 days, extended back to the 1st of the month, in UTC days.

## Acceptance Criteria

- AC-1 A user with only `Schema.Read` sees only the Schemas tab.
- AC-2 Changing any connection value after a passed test blocks Save while AI is on.
- AC-3 No saved API key is ever displayed.
- AC-4 Row buttons match `allowedActions` exactly.

Tests: `src/modules/admin/users/*.test.ts*`, `src/modules/admin/ai/*.test.ts*`.

# Implementation Log

| Date | Task | Work item | Type | What changed | Sections updated |
|---|---|---|---|---|---|
| 2026-12-22 | SPEC-REVIEW | not assigned | docs | First version, written from the source at commit 6f0fd84. No code change. Tests NOT RUN | All |
