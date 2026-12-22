---
title: "Allow watched folders"
description: "Choose which folders on the server Bold IDP may read, so users can add watched folders."
---

## How it works

Bold IDP reads only folders inside an **allowed root** set by an administrator. With no root set, the Watched folders page says "not configured" and **Browse…** is unavailable. The folders must be on the API server's own disks; network shares are not supported.

## Step 1: Create the folders

Create a root and one folder per source inside it, for example:

```
D:\BoldIdpIntake
D:\BoldIdpIntake\Invoices
D:\BoldIdpIntake\Scanner
```

Scanners usually reach these folders through a Windows share you create for them; Bold IDP itself reads the local path.

## Step 2: Allow the root

| Setting | Example | Notes |
|---|---|---|
| `FolderIntake:AllowedRoots` | `["D:\\BoldIdpIntake"]` | One or more roots. As environment variables: `FolderIntake__AllowedRoots__0`, `__1`, … |
| `FolderIntake:MaxFileSizeMb` | 100 | Larger files go to the Failed folder. |
| `FolderIntake:MaxFilesPerScan` | 200 | Files imported per folder per check; the rest wait. |
| `FolderIntake:TickSeconds` | 30 | How often the server looks for folders that are due. |

Restart the server, then open `https://idp-api.example.com/api/v1/folder-sources/settings`. It must show `"enabled":true` and your root under `allowedRoots`.

## Step 3: Grant file rights

Give the account that runs the API (on IIS: `IIS AppPool\<pool name>`) **Modify** rights on each root. Without Modify, **Test folder** shows *Server can change files* failed and imported files cannot be moved.

**Important:** Run only one Bold IDP API instance per folder. Two servers watching the same folder would import files twice.

Users then add folders from [Watched folders](../../user-guide/integrations/watched-folders).
