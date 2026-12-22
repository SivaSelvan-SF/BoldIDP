---
title: "Security"
description: "How Bold IDP protects sign-ins, data and secrets, and what you should configure."
---

## Sign-in and sessions

- Passwords are stored as salted hashes. They need at least 8 characters with a letter and a number.
- Sessions last 8 hours by default (`Identity:SessionLifetimeHours`). Disabling a user ends their access.
- Sign-in attempts are rate-limited per address to slow down password guessing.
- Every API request needs a signed-in user, except health checks and the API source inbound endpoint, which uses its own API key.

## Access control

The server checks permissions on every request. See [Roles and permissions](./roles).

## Secrets

- Environment variables, destination passwords and mail tokens are encrypted with AES-256-GCM using `Integrations:SecretEncryptionKey`. Saved values are never returned to the browser.
- The server refuses to start outside development without its own encryption key.
- Bold IDP never sees Microsoft or Google passwords; it keeps encrypted refresh tokens.
- API source keys and HMAC secrets are shown once and stored as hashes.

## API sources

- Optional HMAC-SHA256 request signing with a 5-minute timestamp window stops tampering and replay.
- Allowed IP ranges, per-source and per-tenant rate limits, and blocking after repeated failed authentication.
- Requests and rejections are written to the audit log.

## AI

AI is off until an administrator turns it on. Masking hides sensitive fields, and a schema can be excluded from AI. See [AI settings](./ai-settings).

## Your checklist

- Use HTTPS for the web client and the API.
- Set `Integrations:SecretEncryptionKey` and keep it out of backups of the same server.
- Set `Cors:AllowedOrigins` to your web client address only.
- Keep secrets in environment variables or a vault, never in files that are copied around.
- Remove `Identity:BootstrapAdmin` after the first administrator signs in.
- Renew Microsoft and Google client secrets before they expire.
- Review the [audit log](./audit-log) regularly.
