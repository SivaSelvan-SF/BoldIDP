---
title: "Troubleshooting reference"
description: "Common messages, their causes and fixes, by area."
---

When a provider sign-in fails, the server log line marked `EmailIntake` names the provider's error code. For API errors, see [Errors and rate limits](../api/errors).

## Microsoft 365

| What you see | Cause | Fix |
|---|---|---|
| "Microsoft sign-in is not configured on the server yet" | Client ID or secret missing | Set both and restart. |
| "Could not load the sign-in options from the server" | Server not running, or failed to start | Start it; check that `/api/v1/email-sources/settings` opens. |
| **Approval required** at sign-in | Admin consent not granted, or the server asks for permissions IT did not approve | Ask an administrator to grant consent, or use read-only mode if only `Mail.Read` is approved. |
| "Grant admin consent" is greyed out | You are not an administrator (owners cannot grant) | Ask IT. |
| Approval screen lists "read and write" with read-only mode on | The setting is not loaded | The settings page must show `readOnlyProviders`; restart. |
| `invalid_client` / `AADSTS7000215` | Wrong client secret (Secret ID copied instead of Value) or expired | Create a new secret, copy its Value, set it, restart. |
| `AADSTS50011` | Redirect URI in Entra differs from the server's | Make them identical, including https and port. |
| `AADSTS700016` | Client ID wrong, or app not available in this directory | Copy the Application (client) ID again; check supported account types. |
| `AADSTS50194` | Single-tenant app with Tenant = organizations | Set Tenant to your Directory (tenant) ID, or make the app multi-tenant. |
| "No permission … Shared mailboxes need Full Access" | Signed-in user lacks access to the shared mailbox | An Exchange administrator grants Full Access. |

## Gmail

| What you see | Cause | Fix |
|---|---|---|
| No Google button | Google client ID or secret missing | Set both and restart; check the settings page. |
| "Access blocked: … has not completed the Google verification process" / `Error 403: access_denied` | External app in Testing and the account is not a test user, or the scope is not approved | Add the account under **Audience › Test users**, or publish and verify the app. |
| `redirect_uri_mismatch` | Redirect URI in Google differs from the server's | Make them identical, including https and port. |
| "Reading the signed-in account failed (403)" | Gmail API not enabled | Enable the Gmail API, then sign in again. |
| "needs permission to read and change mail" | The Gmail permission was unticked | Sign in again and leave it ticked. |
| "did not grant offline access" | Google remembered an earlier approval without a refresh token | Remove Bold IDP at myaccount.google.com › Security › Third-party connections, then sign in again. |
| OAuth user cap reached | Unverified app with a restricted scope | Complete verification. See [Gmail in production](./email/gmail-production). |
| Missing domain | Authorized domain not configured or verified | Add and verify the domain. |
| Source turns **Needs Attention** every week | External app in Testing (7-day limit) | Use Internal, mark the app Trusted, or publish it. |

## All email providers and hosting

| What you see | Cause | Fix |
|---|---|---|
| "Your browser blocked the sign-in window" | Pop-up blocker | Allow pop-ups for the Bold IDP site. |
| "This client origin is not allowed" | Bold IDP opened at an address other than `App:PublicUrl` | Use the `App:PublicUrl` address, or add the other address to `Cors:AllowedOrigins` and restart. |
| Microsoft or Google sign-in refused, or links in emails point to `localhost` | `App:PublicUrl` not set | Set it to the address people use, register the matching redirect address, and restart. |
| "The sign-in did not finish on the server" | Server error during the provider callback | Read the server log line marked `EmailIntake`; it names the provider error. |
| Every source shows **Needs Attention** after a restore, or after the server container was recreated | The key folder (`ApiIntake:DataProtectionKeysPath`) is missing or different | Restore the same key folder, or sign in to the mailboxes and enter SFTP passwords again. |

## SFTP

| What you see | Cause | Fix |
|---|---|---|
| "This server is on a private network. Ask an administrator to allow it." | The SFTP or REST server has a private address | Add it as `name:port` to `Sftp:AllowedPrivateServers` (or `Rest:AllowedPrivateServers`) and restart. See [Servers on a private network](./configuration#servers-on-a-private-network). |
| "This server address is not allowed." | `localhost`, loopback, link-local or a cloud metadata address | Use the server's network host name. These addresses cannot be allowed. |
| Server stops at startup: "No audit integrity key is available" | `Integrations:SecretEncryptionKey` missing, or not a base64 key of 32 bytes | Set it. See [Configuration reference](./configuration#keys-and-licence). |
| Connection times out | Port 22 blocked, or storage firewall | Open outbound port 22; allow the Bold IDP server's IP on the storage firewall. |
| Host key mismatch | Fingerprint changed or wrong | Compare with the server's fingerprint, or Microsoft's list for Azure. |
| Azure SFTP login fails | Wrong user name format or the .dfs host | Use `account.user` or `account.container.user`, and the `.blob.core.windows.net` host. |
