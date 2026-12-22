---
title: "Microsoft 365 (Outlook)"
description: "Register Bold IDP in Microsoft Entra once, so users can connect Microsoft 365 mailboxes."
---

## Overview

Bold IDP signs in to Microsoft 365 (Exchange Online) with your organization's own app registration in Microsoft Entra. You create it once. After that, users add mailboxes from the [Email sources](../../user-guide/integrations/email-sources) screen without server changes.

Bold IDP never sees mailbox passwords. Microsoft returns a refresh token, which the server stores encrypted.

### Access modes

| Mode | Microsoft permissions | After import | Mailboxes | Use for |
|---|---|---|---|---|
| **Full** (default) | `Mail.ReadWrite`, `Mail.ReadWrite.Shared` | Mark as read, move to a folder or Deleted Items | Own and shared | Production |
| **Read-only** | `Mail.Read` | Email left unchanged; imported once | Own only | Organizations that approve read access only (trials) |

### You need

- Someone who can register apps and grant admin consent in Microsoft Entra (often IT).
- The address of your Bold IDP API server, for example `https://idp-api.example.com`.

## Step 1: Register the app

You end this step with an Application (client) ID, a client secret value and admin consent.

1. Open the Microsoft Entra admin center and go to **App registrations › New registration**.
2. Name: `Bold IDP Email Intake`.
3. Supported account types: **Multiple Entra ID tenants**. Single tenant also works; then set the server's `Tenant` to your Directory (tenant) ID.
4. Redirect URI: platform **Web**, value exactly `https://idp-api.example.com/api/v1/email-sources/oauth/microsoft/callback`. For a local evaluation also add `https://localhost:56432/api/v1/email-sources/oauth/microsoft/callback`.
5. Click **Register**. On **Overview**, copy the **Application (client) ID**.
6. Go to **Certificates & secrets › Client secrets › New client secret**, choose an expiry and click **Add**. Copy the **Value** at once (not the Secret ID); it is shown only once. Note the expiry date.
7. Go to **API permissions › Add a permission › Microsoft Graph › Delegated permissions** and add the permissions for your mode (table below).
8. Click **Grant admin consent for &lt;your organization&gt;**. Only a Global, Cloud Application or Privileged Role Administrator can do this; the app's owner cannot.

| Mode | Delegated permissions |
|---|---|
| Full | `openid`, `email`, `profile`, `offline_access`, `User.Read`, `Mail.ReadWrite`, `Mail.ReadWrite.Shared` |
| Read-only | `openid`, `email`, `profile`, `offline_access`, `User.Read`, `Mail.Read` |

**Caution:** Use **Delegated** permissions only. An **Application** permission such as `Mail.Read` (Application) lets an app read every mailbox in the organization. Bold IDP does not use it; remove it if present.

## Step 2: Configure the server

Set these settings on the API server and restart it. See [Configuration reference](../configuration) for where settings go on each host.

| Setting | Value |
|---|---|
| `EmailIntake:ConnectorMode` | `Live` |
| `EmailIntake:OAuth:RedirectBaseUrl` | `https://idp-api.example.com` |
| `EmailIntake:OAuth:Microsoft:ClientId` | The Application (client) ID |
| `EmailIntake:OAuth:Microsoft:ClientSecret` | The client secret value |
| `EmailIntake:OAuth:Microsoft:ReadOnly` | `false` (default), or `true` for read-only mode |
| `EmailIntake:OAuth:Microsoft:Tenant` | `organizations` (default); your tenant ID for a single-tenant app; `common` to also allow personal Outlook accounts |

**Important:** Never put the client secret in `appsettings.json` or `web.config`. Use environment variables or a secret store.

Check the result at `https://idp-api.example.com/api/v1/email-sources/settings`. It must show `"connectorMode":"Live"` and `"Microsoft365":true`; in read-only mode also `"readOnlyProviders":["Microsoft365"]`. The server reads these settings only at startup.

## Step 3: Add a mailbox and test

Follow [Email sources](../../user-guide/integrations/email-sources). Choose **Microsoft 365 (Outlook)**, sign in, enter the mailbox address, test and save. Send the mailbox an email with a PDF; it appears under Email activity within the check interval.

## Read-only mode

Use it when your organization approves only `Mail.Read`. It is meant for trials; for production, ask for full access.

| Behaviour | Full mode | Read-only mode |
|---|---|---|
| Permission asked at sign-in | Read and write mail, own and shared | Read mail only |
| After import | Mark as read / move | Leave in mailbox (email unchanged) |
| Repeat imports prevented by | Moving the email | A record of imported emails on the server |
| Emails already in the mailbox | Imported on the first check | Skipped: only email received after the source is saved |
| Shared mailboxes | Yes, with Full Access | No, own mailbox only |
| Email that keeps failing | Moved to the failure folder | Logged as Failed and left in place |

The dialog shows a yellow **Read-only access (testing)** note and offers only **Leave in mailbox**. To switch back, set `ReadOnly` to `false`, grant the full permissions from Step 1, and restart. Sources saved with **Leave in mailbox** must then be edited to choose another action.

## Renew the client secret

Before the secret expires (the date is shown in Entra), create a new one, update `ClientSecret` and restart. An expired secret makes every Microsoft 365 source show **Needs attention**.

For errors, see [Troubleshooting › Microsoft 365](../troubleshooting#microsoft-365).
