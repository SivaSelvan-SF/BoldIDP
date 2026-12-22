---
title: "Watched folders"
description: "Import files that scanners or other systems save to a folder on the Bold IDP server."
---

## Before you start

- An administrator must allow the folders on the server. See [Allow watched folders](../../admin-guide/sources/watched-folders). Until then, the page says watched folders are not configured.
- The folder must be on the Bold IDP server's own disks. Network shares (`\\server\share`) are not supported.

## Add a watched folder

1. Go to **Integrations › Watched folders** and click **Add watched folder**.
2. **Connect**: click **Browse…**, open an allowed root, click the folder and click **Use this folder**. The **Name** fills in from the folder; change it if you like. You can also type the full path.
3. **What to import**: choose the file types, an optional file name pattern, and the schedule.
4. **After import**: choose to move the file to a subfolder or delete it.
5. **Review**: click **Test folder**. Each check must pass: allowed folder, folder exists, server can read, server can change files, and how many files are waiting. Testing never moves or imports anything. Then click **Save and start**.

<!-- Screenshot: Add watched folder dialog with the folder browser -->

## Settings

| Setting | Default | Notes |
|---|---|---|
| **Include subfolders** | Off | The Processed and Failed subfolders are never scanned. |
| **File types** | PDF, JPG, PNG | Untick types you do not want. |
| File name pattern | Empty (all files) | `*` matches any text, `?` one character. Example: `INV_*.pdf`. |
| Wait until unchanged | 30 seconds | 10, 30, 60 or 120 seconds, so files still being written are not taken. |
| **Then** (after import) | Move the file to a subfolder | Or **Delete the file**. Keep a copy elsewhere if you need one. |
| **Subfolder for imported files** | Processed | Created inside the watched folder. |
| **Subfolder for files that fail** | Failed | Created inside the watched folder. |
| **Retry a failed file** | 3 times | 1, 3 or 5. |
| **Check the folder every** | 5 minutes | 1, 5, 15 or 60 minutes. |

## How files are handled

Files are taken oldest first. A file is moved or deleted only after Bold IDP has imported it.

| File in the folder | What happens | Folder activity |
|---|---|---|
| Selected type, matches the pattern, unchanged for the wait time | Imported, then moved to Processed (or deleted) | Imported |
| Still being written, or open in another program | Left alone until a later check | Nothing |
| Same name already in Processed | Saved as `name (2).pdf`, `name (3).pdf` … | Imported |
| Other type, or name does not match the pattern | Left in place | Skipped, once |
| Temporary or hidden (`~$…`, `.tmp`, `.part`, `.crdownload`, dot-files) | Ignored | Nothing |
| Empty, or larger than the size limit (100 MB by default) | Moved to Failed at once | Failed |
| Import error | Retried on later checks, then moved to Failed | Failed, with the attempt count |

**Important:** If the folder is missing or unreadable, or a file was imported but could not be moved, the folder shows **Needs attention** and stops. Fix the problem shown, then click **Check again**. Files stay in the folder until then.

**Note:** Deleting a watched folder in Bold IDP never deletes files on disk.
