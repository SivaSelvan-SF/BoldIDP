---
title: "Integrations overview"
description: "Connect where documents come from (sources) and where results go (destinations)."
---

## Open Integrations

In the menu, click **Integrations**. You need the Schema Designer or Tenant Administrator role. Others may see pages in view-only mode.

![The Integrations page: the source list on the left, and Source Health with sources that need attention.](../../../../assets/screenshots/integrations-overview.png)

![Documents come from web upload, email, SFTP and Azure Blob Storage, or the REST API; approved data goes to REST API endpoints, databases or SFTP servers.](../../../../assets/flow-integrations.svg)

## Sources

The overview lists **All Sources** with their health: **Working**, **Needs Attention**, or **Paused or Draft**. Click **Open** or **Details** to go to a source.

| Source type | Use it when | Page |
|---|---|---|
| **Email** | Documents arrive as email attachments in Microsoft 365, Gmail or another IMAP mailbox. | [Email sources](./email-sources) |
| **SFTP** | Partners or systems put files on an SFTP server, including Azure Blob Storage. | [SFTP sources](./sftp-sources) |
| **REST API** | Your own application sends documents over HTTPS. | [API sources](./api-sources) |

## Delivery

| Page | Purpose |
|---|---|
| [Destinations](./destinations) | Where approved data is sent: a REST API, a database or an SFTP server. |
| [Deliveries](./deliveries) | Every document sent and how each delivery went. |

## Settings

[Environment variables](./environment-variables) hold passwords, keys and tokens that sources and destinations use.

**Note:** Microsoft 365 and Gmail sign-in need one-time setup on the server by an administrator. See [Microsoft 365](../../admin-guide/email/microsoft-365) and [Gmail](../../admin-guide/email/gmail).

## Common source actions

| Action | What it does |
|---|---|
| **Add** | Opens a four-step dialog: **Connect**, **What to Import**, **After Import**, **Review**. Use **Next** and **Back**, or click a step. You can save from any step; if something is missing, Bold IDP opens the step with the error. |
| **Test Connection** | In the dialog: checks the connection without importing anything. |
| **Pause** / **Resume** | Stops or restarts the schedule. Files and mail stay where they are while paused. |
| **Sync** | Checks an email source now, without waiting for the schedule. |
| **Sign In Again** | For an email source that shows **Needs Attention**: signs in to the mailbox again. |
| **Edit** | Opens the source's dialog to change its settings. |
| **View Activity** | Shows only this source's rows in the activity table. |
| **Delete** | Removes the source. Mail and files already imported are kept. |
