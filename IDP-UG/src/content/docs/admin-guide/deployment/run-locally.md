---
title: "Run locally for evaluation"
description: "Run the API server and web client on one Windows PC to try Bold IDP."
---

**Important:** This setup is for evaluation. It uses a development certificate and, by default, an in-memory database that is cleared on every restart.

## Requirements

.NET 10 SDK and Node.js 20 or later.

## Step 1: Start the API server

In PowerShell, in the server folder:

```powershell
dotnet dev-certs https --trust
dotnet run --project src/BoldIdp.Api
```

The API listens on `https://localhost:56432`. Keep the window open: background checks of mailboxes, folders and SFTP servers run inside it.

Store secrets for local runs in .NET user secrets, which live in your Windows profile and never in the project folder:

```powershell
dotnet user-secrets --project src/BoldIdp.Api set "EmailIntake:ConnectorMode" "Live"
dotnet user-secrets --project src/BoldIdp.Api set "EmailIntake:OAuth:RedirectBaseUrl" "https://localhost:56432"
dotnet user-secrets --project src/BoldIdp.Api list
```

## Step 2: Start the web client

In a second window, in the client folder:

```powershell
npm install
npm run dev
```

Open the address it prints, normally `http://localhost:5173`. To use an API at another address, create `.env.local` with `VITE_BOLD_IDP_API_BASE_URL=https://localhost:56432`.

**Note:** The client address must be allowed by the server (`Cors:AllowedOrigins`). Ports 5173–5175 on localhost are allowed in development; another port must be added, or sign-in is refused with *This client origin is not allowed*.

## Step 3: Check the settings pages

| Address | Shows |
|---|---|
| `https://localhost:56432/api/v1/email-sources/settings` | Email connector mode and the providers that are configured |
| `https://localhost:56432/api/v1/folder-sources/settings` | Whether watched folders are enabled, and the allowed roots |

The server reads settings only at startup. Restart it after every change.
