---
title: "Prerequisites"
description: "What you need before installing Bold IDP."
---

## Components

| Part | What it is |
|---|---|
| **Server** | .NET 10 service: processing, integrations and storage access. Listens on port 8080. |
| **Web app** | Static files served by nginx, which also forwards `/api` and `/health` to the server. People open only this address. |
| **Database** | PostgreSQL or SQL Server. |

## Ways to install

| Option | Use it for |
|---|---|
| [Docker](./docker) | Servers that run containers. |
| [Windows (without Docker)](./windows) | One Windows computer with PostgreSQL, the server and nginx. |
| [Run locally](./run-locally) | Trying Bold IDP on your own PC. |

## Data storage

| Item | Options |
|---|---|
| Database (`Database:Provider`) | **PostgreSql** or **SqlServer** for production. **InMemory** (default) keeps nothing after a restart and is for evaluation only. |
| Document files (`Storage:Provider`) | Local disk, Amazon S3 (or compatible), Azure Blob Storage, or Google Cloud Storage. |
| Keys | A persistent folder for the key ring (`ApiIntake:DataProtectionKeysPath`). |

## Network

- Browsers reach the web app over HTTPS, at one address (for example `https://idp.example.com`). You need a certificate for it.
- The server reaches: your mail providers (Microsoft Graph, Gmail API, or IMAP port 993), SFTP servers (port 22), destinations, and the AI provider if used (port 443).
- An outgoing mail server (SMTP, port 587) for invitations and password resets.
- Browsers also load fonts from `fonts.googleapis.com` and `fonts.gstatic.com`.

## Accounts

- A Syncfusion licence key, supplied with your Bold IDP licence. Both the server and the web app need it.
- For email sources: a Microsoft Entra or Google Cloud administrator. See [Microsoft 365](../email/microsoft-365) and [Gmail](../email/gmail).
