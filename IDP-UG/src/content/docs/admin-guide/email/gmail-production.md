---
title: "Gmail in production"
description: "Publish an External Google app and complete Google verification for the restricted Gmail scope."
---

## Why verification is needed

Bold IDP uses the `https://www.googleapis.com/auth/gmail.modify` scope to read messages and attachments, apply labels after processing, and prevent duplicate imports. Google classes it as a **restricted** scope.

| Configuration | Who can connect | User limit | Verification |
|---|---|---|---|
| Internal | Users in the same Google Workspace | Unlimited | No |
| External (Testing) | Test users only | 100 | No |
| External (Production) | Any Google account | Unlimited after approval | Yes |

**Important:** Publishing an app to production does not verify it. Restricted scopes also need a yearly third-party security assessment. Plan several weeks, and start only if you must connect mailboxes outside your Workspace.

## Step 1: Branding

In **Google Auth Platform › Branding**, set:

| Setting | Example |
|---|---|
| App name | Bold IDP |
| User support email | support@yourcompany.com |
| Home page | https://idp.example.com |
| Privacy policy | https://idp.example.com/privacy |
| Terms of service | https://idp.example.com/terms |

All URLs must be public and use HTTPS.

## Step 2: Authorized domains

Add the top private domain, for example `example.com` for `https://idp.example.com`; not `idp.example.com` and not a URL. Verify the domain in Google Search Console (add it, complete DNS verification), then check it appears under **Authorized domains**. Otherwise Google shows *Missing domain*.

## Step 3: Data access

In **Data access › Add or remove scopes**, make sure `openid`, `.../auth/userinfo.email` and `.../auth/gmail.modify` are listed.

## Step 4: Publish and submit

1. In **Audience**, set the user type to **External** and publishing status to **In production**.
2. In the **Verification Center**, submit the app name, logo, home page, privacy policy, terms of service, scope justification, reviewer instructions, a demonstration video and test credentials.
3. Brand verification usually takes a few business days; the restricted scope review takes several weeks.

## The OAuth user cap

Unverified apps have a lifetime cap shown as, for example, *OAuth user cap 1 user / 100 user cap*. New users are blocked once it is reached. Publishing and completing verification removes it.

## Check which Google client is in use

When a user clicks **Sign in with Google**, look at the Google sign-in address:

| Parameter | Tells you |
|---|---|
| `client_id=` | The OAuth client Bold IDP uses. If it is not the one you expect, the server settings are outdated, another deployment slot is active, or the value comes from another configuration source. |
| `scope=` | The permissions requested; must include `gmail.modify`. |
| `redirect_uri=` | The callback, for example `https://idp-api.example.com/api/v1/email-sources/oauth/google/callback`. |

For errors, see [Troubleshooting › Gmail](../troubleshooting#gmail).
