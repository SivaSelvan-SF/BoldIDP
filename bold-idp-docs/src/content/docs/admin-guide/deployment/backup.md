---
title: "Backup and restore"
description: "What to back up so Bold IDP can be restored without entering secrets again."
---

## What to back up

Back up these together, with the server stopped (or from snapshots taken at the same moment):

| Item | Holds |
|---|---|
| Database | Documents' data, reviews, users, schemas, settings, audit, and the SFTP and email sources with their mailbox sign-ins. |
| Document files | `Storage:RootPath`, or the bucket or container. |
| Keys | `Integrations:SecretEncryptionKey`, `Audit:Integrity:Keys:*` when they are set, and the folder in `ApiIntake:DataProtectionKeysPath`. |

**Caution:** Keep the keys apart from the database backup: together they reveal every saved secret. Passwords typed directly into a destination are stored in plain text in the database, so protect the database backup like a password.

On PostgreSQL:

```bash
pg_dump -Fc -f boldidp.dump boldidp
```

On Windows without Docker, back up the database, the `C:\BoldIDP\data` folder and the key. See [Windows](./windows).

## Restore

1. Stop the server.
2. Restore the database and the document files from the same point in time:
   ```bash
   createdb boldidp_restored && pg_restore --exit-on-error -d boldidp_restored boldidp.dump
   ```
3. Start the server with the **same** keys and key folder.
4. Sign in, open a document, and test a destination that has a password.

**Note:** On Windows the key ring is also protected by the Windows account of that computer. After a restore on **another** computer, enter the SFTP passwords and keys and the API source signing secrets again, and sign in to the mailboxes again.
