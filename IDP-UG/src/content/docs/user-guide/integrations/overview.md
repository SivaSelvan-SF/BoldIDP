---
title: "Integrations overview"
description: "Connect where documents come from (sources) and where results go (destinations)."
---

## Open Integrations

In the menu, click **Integrations**. You need the Schema Designer or Tenant Administrator role. Others may see pages in view-only mode.

<!-- Screenshot: Integrations overview with source health -->

## Sources

The overview lists **All sources** with their health: **Working**, **Needs attention**, or **Paused or draft**. Click **Open** or **Details** to go to a source.

| Source type | Use it when | Page |
|---|---|---|
| **Email** | Documents arrive as email attachments in Microsoft 365, Gmail or another IMAP mailbox. | [Email sources](./email-sources) |
| **Watched folders** | Scanners or other systems save files to a folder on the Bold IDP server. | [Watched folders](./watched-folders) |
| **SFTP** | Partners or systems put files on an SFTP server, including Azure Blob Storage. | [SFTP sources](./sftp-sources) |
| **REST API** | Your own application sends documents over HTTPS. | [API sources](./api-sources) |

## Delivery

| Page | Purpose |
|---|---|
| [Destinations](./destinations) | Where approved data is sent: a REST API, a database or an SFTP server. |
| [Deliveries](./deliveries) | Every document sent and how each delivery went. |

## Settings

[Environment variables](./environment-variables) hold passwords, keys and tokens that sources and destinations use.

**Note:** Some source types must first be enabled on the server by an administrator. If a page says the source type is turned off or not configured, see the [Configuration reference](../../admin-guide/configuration) in the Administrator Guide.

## Common source actions

| Action | What it does |
|---|---|
| **Add** | Opens a four-step dialog: **Connect**, **What to import**, **After import**, **Review**. Use **Next** and **Back**, or click a step. You can save from any step; if something is missing, Bold IDP opens the step with the error. |
| **Test** | Checks the connection without importing anything. |
| **Pause / Resume** | Stops or restarts the schedule. Files and mail stay where they are while paused. |
| **Check again** | Retries a source that shows **Needs attention**, after you fix the cause. |
| **View activity** | Shows only this source's rows in the activity table. |
| **Delete** | Removes the source. Mail and files already imported are kept. |
