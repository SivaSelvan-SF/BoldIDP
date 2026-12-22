---
title: "Gmail and Google Workspace"
description: "Register a Google app once, so users can connect Gmail and Google Workspace mailboxes."
---

## Overview

Gmail sign-in uses your organization's own Google app (OAuth client). Register it once; after that, any number of users add mailboxes from the [Email sources](../../user-guide/integrations/email-sources) screen. Bold IDP never sees the Gmail password: Google returns a refresh token, which the server stores encrypted.

### You need

- A Google account that can create a Google Cloud project (for Workspace: an administrator, or a user allowed to create projects).
- The address of your Bold IDP API server, for example `https://idp-api.example.com`.

## Step 1: Register the Google app

1. Open the Google Cloud console and create a project, for example *Bold IDP*.
2. Go to **APIs & Services › Library**, search **Gmail API** and click **Enable**.
3. Go to **Google Auth Platform › Branding** (older consoles: OAuth consent screen). Enter the app name *Bold IDP*, a support email and a developer contact email.
4. Under **Audience**, choose the user type (see [Choose the app type](#choose-the-app-type)):

   - **Internal**: only accounts in your Google Workspace domain. No verification, no 7-day limit.
   - **External**: any Google account, including @gmail.com. It starts in **Testing**; add every mailbox you will connect under **Test users** (up to 100).
5. Under **Data access**, click **Add or remove scopes** and add `openid`, `.../auth/userinfo.email` and `https://www.googleapis.com/auth/gmail.modify`. Save.
6. Go to **Clients** (or **APIs & Services › Credentials**) › **Create client › OAuth client ID**, type **Web application**.
7. Under **Authorized redirect URIs**, add exactly:<br>`https://idp-api.example.com/api/v1/email-sources/oauth/google/callback`<br>`https://idp-api.example.com/api/v1/email-sources/oauth/imap-google/callback`
8. Click **Create** and copy the **Client ID** and **Client secret**. Keep them private.

**Important:** The redirect URI must match character for character: https, host, port and path, with no trailing slash.

## Step 2: Configure the server

| Setting | Value |
|---|---|
| `EmailIntake:ConnectorMode` | `Live` |
| `EmailIntake:OAuth:RedirectBaseUrl` | `https://idp-api.example.com` |
| `EmailIntake:OAuth:Google:ClientId` | `<id>.apps.googleusercontent.com` |
| `EmailIntake:OAuth:Google:ClientSecret` | The client secret |

Restart the server, then open `https://idp-api.example.com/api/v1/email-sources/settings`. It must show `"connectorMode":"Live"` and `"Gmail":true`. If it shows `Fake`, the settings were not picked up.

## Step 3: Add a mailbox and test

1. In **Integrations › Email**, click **Add email source**, choose **Gmail**, enter a name and click **Sign in with Google**.
2. Pick the account and approve access. Keep the Gmail permission ticked. With an External app in Testing, Google first warns *Google hasn't verified this app*: click **Continue**.
3. The dialog shows **Connected** and loads the labels. Pick the label to watch (for example INBOX), filters and the after-import action.
4. Click **Test connection**, then **Save and start**.

## Choose the app type

| Google app setting | Who can connect | Sign-in lasts | Google review |
|---|---|---|---|
| **Internal** | Accounts in your Workspace domain | Until revoked | None |
| **External, Testing** | Up to 100 listed test users | 7 days, then sign in again | None |
| **External, In production** | Any Google account | Until revoked | Required |

For a company on Google Workspace, use **Internal**. A Workspace administrator can also mark the app as **Trusted** (Admin console › Security › API controls), which lifts the 7-day limit for that domain.

To connect @gmail.com or other organizations' mailboxes, you need an External app in production. See [Gmail in production](./gmail-production).
