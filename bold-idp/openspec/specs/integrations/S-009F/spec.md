# S-009F Client SFTP Sources

Spec format: leaf-v3
Specification ID: S-009F
Domain: integrations
Repository: client (server counterpart: bold-idp-server `openspec/specs/integrations/S-009F/spec.md`, design WP-013 T-206)
Work item: IDP-565804 (to confirm)
Status: IMPLEMENTED (v1.0, differences marked). Requirement: SRS "SFTP Source Connector" v1.1
Version: 1.0
Depends on: S-009 (integrations), S-009D (watched folders client patterns), S-009C (activity log patterns)

## 1. Scope

SFTP sources sit next to Watched folders in the Integrations **Files and folders** area. Each source polls a folder on a customer SFTP server and every stable PDF, JPG or PNG file is submitted automatically to Bold IDP processing.

### 1.1 In scope

- Route `/integrations/sftp-sources`, linked from the Integrations side navigation.
- List: name, `user@host:port` and source folder, schedule, after-import action, status pill (Running, Warning, Error, Paused, Draft), last checked, files today; main action Start (Draft), Sync or Resume; menu with Edit, Pause, View activity, Delete (confirmation without typing the name). Only Edit and Delete check `Integrations.Manage` in the client (CG-20).
- Banner when one or more sources are in Warning or Error.
- **SFTP activity** table: SFTP rows of the shared Source activity log (`GET /source-activity`).
- Add/Edit dialog, sections in this order:
  - General: Name (required), Description.
  - Connection: Host (required), Port (required, default 22), Username (required), Authentication method (required: Password, SSH private key, Password + SSH private key).
  - Credentials: Password (typed, or a saved environment variable as `env:NAME`); Private key file (`.pem`, `.key`, `.ppk`, or no extension; max 16 KB); Key passphrase (optional). On edit, saved credentials show "Saved" with **Replace**; untouched fields keep the stored value.
  - Host key (optional, user decision 2026-11-29): fingerprint filled by **Trust this host key** after Test connection, or pasted (`SHA256:` or MD5). When set it is enforced; when empty the source connects and Test connection shows a Warning. A changed key shows old and new with **Replace trusted host key**.
  - Import: Source folder (required, default `/incoming`), Include subfolders, File types (PDF, JPG, PNG; display only).
  - After import: Action (required: Move to Processed folder (default), Delete file, Leave file and track); Processed folder (only for Move, default `/processed`); Failed folder (optional, default `/failed`; empty keeps failed files in place).
  - Schedule: Polling interval 1, 5 (default), 15, 30 or 60 minutes.
  - Buttons: Cancel, Test connection, Save (saves as Draft), Save & start. Save & start is disabled until Test connection passes for the current connection values.
- Test connection result lists each server check with pass, fail or warning and its message.
- Flag `VITE_BOLD_IDP_SFTP_SOURCES_ENABLED` (on unless `false`).

### 1.2 Not in this spec

- Server poller, credential storage, tracking ledger and API: server counterpart S-009F (WP-013 T-206).
- FTP, FTPS, SCP, WebDAV; uploading results back to SFTP.
- Per-source routing to a project or model: files go to the tenant's default pipeline.

## 2. Fixed values (client rules, mirror the server)

| Rule | Value |
| --- | --- |
| Name | 3 to 100 characters, trimmed |
| Description | 0 to 500 characters |
| Host | Hostname, IPv4 or IPv6; no scheme (`sftp://` refused); max 253 characters |
| Port | Integer 1 to 65535 |
| Username | 1 to 128 characters, trimmed |
| Folder paths | Absolute, start with `/`, no `..` segment, trailing `/` removed |
| Folder rules | Processed, Failed and Source folders all differ |
| Private key file | Max 16 KB |
| Polling interval | 1, 5, 15, 30, 60 minutes |
| File types | `.pdf`, `.jpg`, `.jpeg`, `.png`, case-insensitive |

## 3. Behaviour fixed by the requirement (server, shown in the UI)

- A file is imported once it is stable (size and modified time unchanged for 30 s) and is never imported twice for the same path + size + modified time.
- Post-import actions run when Bold IDP accepts the file; extraction failures stay in Bold IDP.
- Existing files are never overwritten on move; a UTC timestamp suffix is added.
- After 3 failed polls the source shows Warning; after 10, or on a host key mismatch, it shows Error and stops.

## 4. Acceptance criteria

- AC-SFTP-UI-01 The Integrations side navigation links to `/integrations/sftp-sources`; the link is hidden when the flag is `false`.
- AC-SFTP-UI-02 List shows status pills and the attention banner; Sync, Start, Pause, Resume call the API.
- AC-SFTP-UI-03 Password field shows only for Password methods; key file and passphrase only for key methods.
- AC-SFTP-UI-04 Processed folder shows only for Move and is then required.
- AC-SFTP-UI-05 Invalid host, port, path or equal folders show field errors and send nothing.
- AC-SFTP-UI-06 Test connection lists each check; on a new host key it shows the fingerprint and Trust this host key.
- AC-SFTP-UI-07 Save & start stays disabled until Test connection passes; any change to a tested field disables it again.
- AC-SFTP-UI-08 On edit, saved credentials are never displayed and are kept when untouched.
- AC-SFTP-UI-09 SFTP activity shows rows of SFTP sources only.
- AC-SFTP-UI-10 Server field errors appear on the matching dialog field.

# Implementation Log

| Task | Date | Change | Gates |
|---|---|---|---|
| T-002 | 2026-11-29 | v1.0 draft from SRS v1.1; SFTP sources placed next to watched folders | n/a (no code yet) |
| T-SFTP | 2026-11-29 | S-009F applied (client) | tsc PASS; integrations tests 133/134 (1 pre-existing WatchedFoldersPage failure); lint NOT RUN |
| BUG-0012 | 2026-12-01 | SFTP destination "Create folder if it does not exist" option (off by default); server: REST Test Connection sends HEAD/GET, SFTP save checks/creates folder | destinations vitest 74/74 PASS; server unit tests 96/96 PASS (Destination filter); inner lane NOT RUN |
| SPEC-REVIEW | 2026-12-22 | Docs only: navigation, row actions, delete confirmation and saved-secret option aligned with the code at 6f0fd84 | Tests NOT RUN |
