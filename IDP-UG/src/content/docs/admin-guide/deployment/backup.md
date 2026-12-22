---
title: "Backup and restore"
description: "What to back up so Bold IDP can be restored without users signing in again."
---

## What to back up

| Item | Holds |
|---|---|
| Database | Documents' metadata, extracted data, reviews, users, schemas, settings and audit. |
| Document storage | The original files (local folder or cloud bucket). |
| Integration storage folder (`EmailIntake:Storage:Path`) | `sources.json` (email sources, no secrets), `connections.json` (signed-in accounts, tokens encrypted), `imported-emails.json` (read-only mode), `folder-sources.json` (watched folders) and the `keys` folder. |
| Configuration | Your environment variables or secret store entries, including `Integrations:SecretEncryptionKey`. |

**Important:** Back up the integration files and the `keys` folder together. Restoring the files without their keys makes every email source show **Needs attention**, and every user must sign in again.

**Caution:** Without the same `Integrations:SecretEncryptionKey`, saved environment variables and destination secrets cannot be decrypted. Keep the key in a safe place separate from the backups.

## Restore

1. Stop the API server.
2. Restore the database, the document storage and the integration storage folder from the same point in time.
3. Restore the configuration with the same encryption key.
4. Start the server and check the source pages for **Needs attention**.

Files in watched folders' **Processed** subfolders are the originals of imported documents; keep or clear them as your retention policy requires.
