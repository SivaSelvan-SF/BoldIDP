---
title: "Run locally for evaluation"
description: "Run the server and web app on one PC to try Bold IDP."
---

**Important:** This setup is for evaluation. By default it uses an in-memory database that is cleared on every restart.

## Requirements

.NET 10 SDK and Node.js 22.

## Step 1: Start the server

In PowerShell, in the server folder:

```powershell
dotnet run --project src/BoldIdp.Api
```

The server listens on `http://localhost:56433` and `https://localhost:56432`. Keep the window open: background checks of mailboxes and SFTP servers run inside it.

## Step 2: Start the web app

In a second window, in the client folder:

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`. The web app forwards `/api` and `/health` to the server, as nginx does on a real server.

## Step 3: Check

Open `http://localhost:5173/health/ready`. It must answer `Healthy` or `Degraded`.

The server reads settings only at startup. Restart it after every change.
