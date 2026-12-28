---
title: "Security"
description: "How Bold IDP protects sign-ins, data and secrets, and what you should configure."
---

## Sign-in and sessions

- Passwords are stored as salted hashes. They need at least 8 characters with a letter and a number.
- Sessions last 8 hours. Disabling a user ends their access.
- Sign-in attempts are rate-limited per address to slow down password guessing.
- Every API request needs a signed-in user, except health checks and the API source inbound endpoint, which uses its own API key.

## Access control

The server checks permissions on every request. See [Roles and permissions](./administration#roles-and-permissions).

## Secrets

- Environment variables and the AI API key are encrypted with AES-256-GCM using `Integrations:SecretEncryptionKey`. The same key signs the audit log. The server does not start without it.
- SFTP passwords and keys, mailbox tokens, IMAP passwords and API source signing secrets are encrypted with a separate key ring, kept in the folder set by `ApiIntake:DataProtectionKeysPath`.
- Saved secrets are never returned to the browser.

**Caution:** A password, key or token typed directly into a **destination** is stored in plain text in the database. To keep it encrypted, save it as an [environment variable](../user-guide/integrations/environment-variables) and choose that variable in the destination.
- Bold IDP never sees Microsoft or Google passwords; it keeps encrypted refresh tokens.
- API source keys and HMAC secrets are shown once and stored as hashes.

## API sources

- Optional HMAC-SHA256 request signing with a 5-minute timestamp window stops tampering and replay.
- Allowed IP ranges, per-source and per-tenant rate limits, and blocking after repeated failed authentication.
- Requests and rejections are written to the audit log.

## AI

AI is off until an administrator turns it on. Masking hides sensitive fields, and a schema can be excluded from AI. See [AI settings](./administration#ai-settings).

## Your checklist

- Use HTTPS for the web app address (`App:PublicUrl`).
- Set `Integrations:SecretEncryptionKey` and `ApiIntake:DataProtectionKeysPath`, and keep the keys apart from database backups.
- Use environment variables for destination passwords, so they are not stored in plain text.
- Restrict access to the database and its backups.
- Add addresses to `Cors:AllowedOrigins` only when people open Bold IDP at more than one address.
- Keep server secrets out of source control and restrict who can read `appsettings.Production.json`.
- Remove `Identity:BootstrapAdmin` after the first administrator signs in.
- Renew Microsoft and Google client secrets before they expire.
- Review the [audit log](./administration#audit-log) regularly.
