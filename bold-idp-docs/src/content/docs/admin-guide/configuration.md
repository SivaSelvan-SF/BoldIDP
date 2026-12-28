---
title: "Configuration reference"
description: "Every server setting, its default, and how to set it on each host."
---

## Where settings go

| Host | How to set | Example |
|---|---|---|
| Docker | Environment variables of the server container | `-e App__PublicUrl=https://idp.example.com` |
| Windows (without Docker) | `server\appsettings.Production.json` | `"App": { "PublicUrl": "https://idp.example.com" }` |

In environment variables, replace each `:` with `__` (two underscores), and use `__0`, `__1` for list items. For example, `Database:Provider` becomes `Database__Provider`.

**Important:** The server reads its settings only at startup. Restart it after every change.

**Caution:** Keep passwords, client secrets and keys out of source control. Restrict who can read `appsettings.Production.json`.

## Required settings

A production server needs at least these:

| Setting | Why |
|---|---|
| `Database:Provider` and `Database:ConnectionString` | Without them all data is lost on every restart. |
| `Integrations:SecretEncryptionKey` | The server does not start without it. |
| `App:PublicUrl` | Invitation and reset links, and mailbox sign-in, need it. |
| `ApiIntake:DataProtectionKeysPath` | Needed when you use SFTP, email or REST API sources. |
| `Identity:BootstrapAdmin:*` | Only for the first start: creates the first administrator. |
| `Syncfusion:LicenseKey` | Without it, values read from documents contain trial text. |

## Web app address

| Setting | Default | Description |
|---|---|---|
| `App:PublicUrl` | empty | The address people use to open Bold IDP, for example `https://idp.example.com`. Used for invitation and password-reset links, Microsoft and Google mailbox sign-in, and the addresses shown for API sources. It is always allowed to call the server. Without it, the server starts but logs a warning, links point to `http://localhost:5173`, and mailbox sign-in is refused. |
| `Cors:AllowedOrigins` | empty | Only when people open the web app at more than one address: each further address. `App:PublicUrl` is always allowed. |

The web app and the server share one address: the web app forwards `/api` and `/health` to the server. No separate API address is needed.

## Database and storage

| Setting | Default | Description |
|---|---|---|
| `Database:Provider` | InMemory | `InMemory` (evaluation only; nothing survives a restart), `SqlServer` or `PostgreSql`. |
| `Database:ConnectionString` | empty | Required for SqlServer and PostgreSql. |
| `Storage:Provider` | Local | `Local`, `S3`, `AzureBlob` or `GoogleCloudStorage`. |
| `Storage:RootPath` | /var/lib/boldidp/files | Folder for Local storage. |
| `Storage:S3:BucketName / Region / ServiceUrl / ForcePathStyle` | — / us-east-1 / empty / false | Amazon S3 or an S3-compatible service. Set `ServiceUrl` (and usually `ForcePathStyle` true) for services such as MinIO. |
| `Storage:S3:AccessKeyId / SecretAccessKey` | empty | Leave empty to use the server's AWS role or credential chain. |
| `Storage:AzureBlob:ConnectionString` or `AccountUrl` | empty | A connection string, or the account address when the server uses a managed identity. |
| `Storage:AzureBlob:ContainerName` | boldidp-documents | Container for documents. |
| `Storage:GoogleCloudStorage:BucketName` | empty | Bucket for documents. |
| `Storage:GoogleCloudStorage:CredentialsFile` or `CredentialsJson` | empty | Service account key. Empty uses the server's default Google credentials. |

The bucket or container must already exist.

## Keys and licence

| Setting | Default | Description |
|---|---|---|
| `Integrations:SecretEncryptionKey` | — | **Required.** A base64 key of 32 bytes, for example from `openssl rand -base64 32`. Encrypts environment variables and the AI API key, and is also used to derive the key that signs the audit log. The server does not start without it. |
| `ApiIntake:DataProtectionKeysPath` | empty | A persistent folder for the key ring that encrypts SFTP passwords and keys, mailbox tokens, IMAP passwords and API source signing secrets. Without it, these must be entered again after the server is recreated. All servers must use the same folder. |
| `Syncfusion:LicenseKey` | empty | Your Syncfusion licence key. Without it, values read from documents contain trial text such as "Created with a trial version of Syncfusion". |

**Caution:** Keep a copy of `Integrations:SecretEncryptionKey` in a safe place. If it is lost or changed, every secret it encrypts must be entered again, and older audit entries no longer verify.

### Audit key (older installations only)

A new installation needs no audit key setting: the key is derived from `Integrations:SecretEncryptionKey`.

| Setting | Description |
|---|---|
| `Audit:Integrity:ActiveKeyId` | Only on an installation that already sets it. Name of the key that signs new audit entries. |
| `Audit:Integrity:Keys:<id>` | The key itself, base64, at least 32 bytes. Keep old keys listed so older entries still verify. |

**Important:** An installation that already sets these two must keep them; otherwise older audit entries no longer verify. Do not add them to an installation that already signs with the derived key.

## First administrator and email

| Setting | Default | Description |
|---|---|---|
| `Identity:BootstrapAdmin:Name / Email / Password` | empty | On start, creates a Tenant Administrator if no user has that email. All three are needed. Remove them after the first sign-in. |
| `Email:Host` | empty | SMTP server for invitation and password-reset emails, for example `smtp.office365.com`. |
| `Email:Port` | 587 | The connection always uses TLS (STARTTLS). Port 465 is not supported. |
| `Email:Username` | empty | Must be an email address: emails are also **sent from it**. Microsoft 365 and Gmail need an app password. |
| `Email:Password` | empty | Leave empty for an internal mail relay without sign-in. |

If `Email:Host` or `Email:Username` is empty, no email is sent. Administrators can still copy invitation and reset links from **Administration › Users**.

## Email sources

| Setting | Default | Description |
|---|---|---|
| `EmailIntake:OAuth:Microsoft:ClientId / ClientSecret` | empty | From the Microsoft Entra app. Both are needed. |
| `EmailIntake:OAuth:Microsoft:Tenant` | organizations | Your tenant ID for a single-tenant app. |
| `EmailIntake:OAuth:Microsoft:ReadOnly` | false | true for read-only (Mail.Read) mode. |
| `EmailIntake:OAuth:Google:ClientId / ClientSecret` | empty | From the Google OAuth client. Both are needed. |
| `EmailIntake:Imap:AllowPrivateHosts` | false | true to allow IMAP servers on a private network, such as a self-hosted mail server. |
| `EmailIntake:TickSeconds` | 30 | How often the server looks for mailboxes that are due. |

Register `<App:PublicUrl>/api/v1/email-sources/oauth/microsoft/callback` (or `.../google/callback`) as the redirect address. See [Microsoft 365](./email/microsoft-365) and [Gmail](./email/gmail). IMAP needs no setting.

## SFTP sources

| Setting | Default | Description |
|---|---|---|
| `SftpIntake:StabilitySeconds` | 30 | A file must be unchanged this long before it is imported. |
| `SftpIntake:MaxFilesPerCycle` | 500 | Files per source per check. |
| `SftpIntake:ConnectTimeoutSeconds` | 15 | Connection timeout. |
| `SftpIntake:TestTimeoutSeconds / OperationTimeoutSeconds` | 10 / 30 | Timeouts for **Test connection** and for each file operation. |
| `SftpIntake:PostActionWarningHours` | 24 | A file that could not be moved or deleted for this long puts the source in Warning. |
| `SftpIntake:LedgerRetentionDays` | 90 | How long Bold IDP remembers files that are no longer on the server. |

## Servers on a private network

Bold IDP refuses SFTP and REST servers whose address is on a private network (for example 10.x.x.x or 192.168.x.x), so that integrations cannot reach internal systems by mistake. To allow a trusted internal server, list it exactly as the source or destination uses it.

| Setting | Default | Description |
|---|---|---|
| `Sftp:AllowedPrivateServers` | empty | SFTP servers (sources and destinations) on a private network, each as `name:port`, for example `sftp.internal.local:22`. Use `[address]:port` for IPv6. No wildcards. |
| `Rest:AllowedPrivateServers` | empty | The same, for REST API destinations and their token addresses, for example `erp.internal.local:443`. |

**Note:** `localhost`, loopback, link-local and cloud metadata addresses are always refused, even when listed. In environment variables use `Sftp__AllowedPrivateServers__0`, `Sftp__AllowedPrivateServers__1` and so on.

## API sources

| Setting | Default | Description |
|---|---|---|
| `ApiIntake:MaxPagesPerDocument` | 500 | Documents with more pages are refused (422 PageLimitExceeded). |
| `ApiIntake:TrustedProxies` | empty | Address or range of a reverse proxy whose X-Forwarded-For header is trusted, for example the web app's network. Set it when an API source checks caller addresses. |
| `ApiIntake:RateLimits:PerSourcePerMinute` | 60 | Requests per source per minute. |
| `ApiIntake:RateLimits:PerSourcePerDay` | 10000 | Requests per source per day. |
| `ApiIntake:RateLimits:PerTenantPerMinute` | 300 | Requests for all sources per minute. |
| `ApiIntake:RateLimits:FailedAuthThreshold / FailedAuthWindowMinutes / BlockMinutes` | 20 / 5 / 15 | After 20 failed authentications in 5 minutes, the caller is blocked for 15 minutes. |
| `ApiIntake:Quota:MonthlyPageLimit` | 0 | Pages per month; 0 means no limit. |
| `ApiIntake:Quota:AllowOverage` | false | true to keep accepting documents after the monthly limit is reached. |

The endpoint address shown for each API source is built from `App:PublicUrl`.

## Processing and audit

| Setting | Default | Description |
|---|---|---|
| `Processing:Workers` | 0 | Documents processed at the same time, up to 16. 0 uses half the processor cores, between 1 and 4. |
| `Processing:Classification:MinConfidence` | 0.5 | Lowest classification confidence accepted without review. |
| `Audit:Retention:RetentionYears` | 7 | How long audit records are kept. |
| `Monitoring:StuckQueueThreshold / StuckWindowMinutes` | 100 / 10 | When a queue is reported as stuck. |

AI settings (provider, model and API key) are set only in the app, under **Administration › AI**. There are no server settings for them.

## Fixed values

These are no longer settings:

| Item | Value |
|---|---|
| Sign-in session | 8 hours |
| Mailbox connections | Always real mailboxes (Live) outside development |
| Email and SFTP sources | Always available |
| SMTP encryption | Always STARTTLS |

## Web app

| Setting | Where | Description |
|---|---|---|
| Syncfusion licence key | Docker: `SYNCFUSION_LICENSE_KEY` on the web container. Windows: `config\config.js`. | The web app's own copy of the licence key. Browsers can read it, so put nothing else there. |
| `BOLDIDP_API_UPSTREAM` | Docker web container | Address of the server container. Default `http://api:8080`. |
