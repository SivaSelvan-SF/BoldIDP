---
title: "Deploy on Windows Server (IIS)"
description: "Host the API server and web client on IIS for production."
---

The examples use `https://idp-api.example.com` for the API and `https://idp.example.com` for the web client.

## Step 1: Publish and host the API

1. Install the **ASP.NET Core 10 Hosting Bundle** on the server.
2. Copy the published API to a folder, for example `C:\inetpub\boldidp-api`. To publish from source: `dotnet publish src/BoldIdp.Api -c Release -o C:\inetpub\boldidp-api`.
3. Create an IIS site for the folder with an HTTPS binding and certificate for `idp-api.example.com`.

## Step 2: Set the configuration

Set settings as environment variables for the site's application pool (or machine-wide). Use `__` (two underscores) for each level. Never put secrets in `appsettings.json` or `web.config`.

| Variable | Value |
|---|---|
| `ASPNETCORE_ENVIRONMENT` | `Production` |
| `Database__Provider` / `Database__ConnectionString` | `SqlServer` or `PostgreSql`, and the connection string |
| `Integrations__SecretEncryptionKey` | A 32-byte key in base64 (required outside development) |
| `Cors__AllowedOrigins__0` | `https://idp.example.com` |
| `EmailIntake__Storage__Mode` / `EmailIntake__Storage__Path` | `File`, and for example `D:\BoldIdpData\email-intake` |
| Provider settings | See [Microsoft 365](../email/microsoft-365), [Gmail](../email/gmail), [watched folders](../sources/watched-folders) |

See the full list in [Configuration reference](../configuration).

## Step 3: Rights

Give the application pool identity (`IIS AppPool\<pool>`) **Modify** rights on the storage folder and on watched-folder roots only.

## Step 4: Keep it running

| IIS setting | Value |
|---|---|
| Application pool **Start Mode** | `AlwaysRunning` |
| Application pool **Idle Time-out** | `0` |
| Site **Preload Enabled** | `True` (needs the Application Initialization feature) |

**Important:** Without these, IIS stops the app after 20 idle minutes and mailbox, folder and SFTP checks stop.

**Caution:** Run one instance only. Two servers would import the same email or file twice.

## Step 5: Host the web client

Build the client against the production API and copy the `dist` folder to a static IIS site for `idp.example.com`:

```powershell
$env:VITE_BOLD_IDP_API_BASE_URL = "https://idp-api.example.com"
npm ci
npm run build
```

## Step 6: Check

Restart the site, open `https://idp-api.example.com/api/v1/email-sources/settings` and `https://idp-api.example.com/api/v1/folder-sources/settings`, then sign in at `https://idp.example.com`.

Also add the production redirect URIs to your [Microsoft Entra app](../email/microsoft-365) and [Google app](../email/gmail).
