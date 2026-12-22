---
title: "Prerequisites"
description: "What you need before installing Bold IDP."
---

## Components

| Part | What it is | Hosted on |
|---|---|---|
| **API server** | .NET 10 service: processing, integrations, storage access | IIS on Windows Server, Azure App Service, or any host that runs ASP.NET Core 10 |
| **Web client** | Static files (HTML, JavaScript, CSS) | Any static web host, for example a second IIS site |

## Server software

- ASP.NET Core 10 Runtime, or the **ASP.NET Core 10 Hosting Bundle** for IIS.
- HTTPS certificates for both addresses, for example `https://idp-api.example.com` and `https://idp.example.com`.
- To build the web client yourself: Node.js 20 or later.

## Data storage

| Item | Options |
|---|---|
| Database (`Database:Provider`) | **SqlServer** or **PostgreSql** for production. **InMemory** (default) keeps nothing after a restart and is for evaluation only. |
| Document files (`Storage:Provider`) | Local disk, Amazon S3 (or compatible), Azure Blob Storage, or Google Cloud Storage. |
| Integration state | A folder for email, folder and SFTP source state and keys (`EmailIntake:Storage:Path`). |

## Network

- Browsers reach the web client and the API over HTTPS.
- The API server reaches: your mail providers (Microsoft Graph, Gmail API, or IMAP port 993), SFTP servers (port 22), destinations, and the AI provider if used.
- An outgoing mail server (SMTP) for invitations and password resets.

## Accounts

- A Syncfusion license key for the server (`Syncfusion:LicenseKey`), supplied with your Bold IDP license.
- For email intake: a Microsoft Entra or Google Cloud administrator. See [Microsoft 365](../email/microsoft-365) and [Gmail](../email/gmail).
