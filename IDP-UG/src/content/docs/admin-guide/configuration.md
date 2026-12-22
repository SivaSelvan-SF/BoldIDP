---
title: "Configuration reference"
description: "Every server setting, its default, and how to set it on each host."
---

## Where settings go

| Host | How to set | Example |
|---|---|---|
| Local evaluation | .NET user secrets | `dotnet user-secrets --project src/BoldIdp.Api set "FolderIntake:AllowedRoots:0" "D:\\BoldIdpIntake"` |
| IIS | Environment variables on the application pool or machine | `FolderIntake__AllowedRoots__0` |
| Azure App Service | Settings › Environment variables | `FolderIntake__AllowedRoots__0` |

In environment variables, replace each `:` with `__` (two underscores), and use `__0`, `__1` for list items.

**Important:** The server reads its settings only at startup. Restart it after every change.

**Caution:** Never put passwords, client secrets or keys in `appsettings.json` or `web.config`.

## General

| Setting | Default | Description |
|---|---|---|
| `ASPNETCORE_ENVIRONMENT` | — | Production on servers. Development turns on development-only conveniences. |
| `Cors:AllowedOrigins` | empty | Web client addresses allowed to call the API, for example https://idp.example.com. |
| `Syncfusion:LicenseKey` | empty | Your Syncfusion license key. Set it as a secret, not in files. |
| `Integrations:SecretEncryptionKey` | — | Base64 32-byte key that encrypts saved secrets. Required outside development. |

## Database and storage

| Setting | Default | Description |
|---|---|---|
| `Database:Provider` | InMemory | InMemory (evaluation only), SqlServer or PostgreSql. |
| `Database:ConnectionString` | empty | Required for SqlServer and PostgreSql. |
| `Storage:Provider` | Local | Local, S3, AzureBlob or GoogleCloudStorage, with the matching Storage:\* settings. |
| `Storage:RootPath` | /var/lib/boldidp/files | Folder for Local storage. |

## Sign-in and email

| Setting | Default | Description |
|---|---|---|
| `Identity:SessionLifetimeHours` | 8 | How long a sign-in lasts. |
| `Identity:InvitationBaseUrl` | empty | Web client address used in invitation and reset links. |
| `Identity:BootstrapAdmin:Name / Email / Password` | empty | Creates the first Tenant Administrator at startup. Remove after first use. |
| `Email:Host / Port / EnableSsl / Username / Password` | — / 587 / true | Outgoing mail (SMTP) for invitations and password resets. |
| `Email:FromAddress / FromName` | — / Bold IDP | Sender of those emails. |

## Email intake

| Setting | Default | Description |
|---|---|---|
| `EmailIntake:Enabled` | true | Turns email sources on or off. |
| `EmailIntake:ConnectorMode` | Fake | Live to contact real mailboxes. Fake simulates sign-in for demos. |
| `EmailIntake:TickSeconds` | 30 | How often the server looks for sources that are due. |
| `EmailIntake:Storage:Mode / Path` | empty | File and a folder, so sources survive restarts. |
| `EmailIntake:OAuth:RedirectBaseUrl` | empty | Public API address used in OAuth callbacks. |
| `EmailIntake:OAuth:Microsoft:ClientId / ClientSecret` | empty | From the Microsoft Entra app. |
| `EmailIntake:OAuth:Microsoft:Tenant` | organizations | Tenant ID for single-tenant apps; common to allow personal accounts. |
| `EmailIntake:OAuth:Microsoft:ReadOnly` | false | true for read-only (Mail.Read) mode. |
| `EmailIntake:OAuth:Google:ClientId / ClientSecret` | empty | From the Google OAuth client. |

## Watched folders

| Setting | Default | Description |
|---|---|---|
| `FolderIntake:AllowedRoots` | empty | Folders users may watch. Empty means the feature is not configured. |
| `FolderIntake:MaxFileSizeMb` | 100 | Larger files go to Failed. |
| `FolderIntake:MaxFilesPerScan` | 200 | Files per folder per check. |
| `FolderIntake:TickSeconds` | 30 | Scheduler interval. |

## SFTP sources

| Setting | Default | Description |
|---|---|---|
| `SftpIntake:Enabled` | true | Turns SFTP sources on or off. |
| `SftpIntake:MaxFileSizeMb` | 50 | Largest file imported. |
| `SftpIntake:StabilitySeconds` | 30 | A file must be unchanged this long before import. |
| `SftpIntake:MaxFilesPerCycle` | 500 | Files per source per check. |
| `SftpIntake:ConnectTimeoutSeconds` | 15 | Connection timeout. |

## API sources

| Setting | Default | Description |
|---|---|---|
| `ApiIntake:PublicBaseUrl` | empty | Public API address shown in endpoints. Defaults to the browser address. |
| `ApiIntake:MaxPagesPerDocument` | 500 | Documents with more pages are refused (422 PageLimitExceeded). |
| `ApiIntake:TrustedProxies` | empty | Proxy addresses whose X-Forwarded-For header is trusted for caller IPs. |
| `ApiIntake:RateLimits:PerSourcePerMinute` | 60 | Requests per source per minute. |
| `ApiIntake:RateLimits:PerSourcePerDay` | 10000 | Requests per source per day. |
| `ApiIntake:RateLimits:PerTenantPerMinute` | 300 | Requests for all sources per minute. |
| `ApiIntake:RateLimits:FailedAuthThreshold / FailedAuthWindowMinutes / BlockMinutes` | 20 / 5 / 15 | After 20 failed authentications in 5 minutes, the caller is blocked for 15 minutes. |
| `ApiIntake:Quota:MonthlyPageLimit` | 0 | Pages per month; 0 means no limit. |

## Processing and audit

| Setting | Default | Description |
|---|---|---|
| `Processing:Classification:MinConfidence` | 0.5 | Lowest classification confidence accepted without review. |
| `Audit:Retention:RetentionYears` | 7 | How long audit records are kept. |
| `Monitoring:StuckQueueThreshold / StuckWindowMinutes` | 100 / 10 | When a queue is reported as stuck. |

## Web client

| Setting | Description |
|---|---|
| `VITE_BOLD_IDP_API_BASE_URL` | The API address, set when the client is built. |
