---
title: "Authentication"
description: "Authenticate API requests with an API key, and optionally sign them with HMAC-SHA256."
sidebar:
  badge:
    text: "Updated"
    variant: "note"
---

## API key

Send the API source's key in the `X-Api-Key` header on every request:

```
X-Api-Key: bdi_…
```

The key belongs to one API source and works only on that source's endpoint. Bold IDP stores only a hash of it.

## HMAC request signing

When the source has **Require HMAC signature** on, every upload also carries a signature of the exact bytes sent. This proves the request came from a holder of the secret and was not changed or replayed.

| Header | Value |
|---|---|
| `X-Timestamp` | The current time in Unix seconds, for example `1797512345`. Accepted within ±300 seconds of the server clock. |
| `X-Signature` | `sha256=` followed by the lowercase hex HMAC-SHA256 of the signed bytes. |

### How to compute the signature

1. Build the complete request body first (the multipart form), as bytes.
2. Signed bytes = the UTF-8 bytes of `{timestamp}.` (the timestamp followed by a dot), followed by the raw body bytes.
3. Key = the UTF-8 bytes of the whole HMAC secret string, including its `bdi_hs_` prefix.
4. Compute HMAC-SHA256 and write it as lowercase hex.
5. Send exactly the bytes you signed. Letting the HTTP library rebuild the body (new boundary) makes the signature invalid.

```python
import hmac, hashlib, time, os

ts = str(int(time.time()))
sig = hmac.new(os.environ["BOLDIDP_HMAC_SECRET"].encode(),
               ts.encode() + b"." + body,     # body = the exact request bytes
               hashlib.sha256).hexdigest()
headers = {"X-Timestamp": ts, "X-Signature": "sha256=" + sig}
```

**Important:** Keep the clock of the sending system synchronised (NTP). A clock more than 5 minutes off gives `401 SignatureExpired`.

## Allowed IP addresses

If the source lists allowed IPs, requests from other addresses get `403 IpNotAllowed`, even with a valid key.

## Sign in for setup and review

The API key works only for uploads. For setup and review requests, sign in as a person and use the token you get back.

```http
POST /api/v1/auth/login
Content-Type: application/json

{ "email": "admin@example.com", "password": "<password>" }
```

**Response:**

```json
{
  "accessToken": "…",
  "expiresOn": "2026-12-28T17:00:00Z",
  "user": { "userId": "…", "userName": "Administrator", "email": "admin@example.com", "roles": ["TenantAdmin"], "permissions": ["…"] },
  "tenant": { "tenantId": "…", "tenantName": "…" }
}
```

Send the token on every request:

```
Authorization: Bearer <accessToken>
```

- The token lasts **8 hours**. After that you get `401`. Sign in again.
- What you can do depends on the user's roles.
- `GET /api/v1/auth/session` shows who is signed in. `POST /api/v1/auth/logout` ends the sign-in.

**Common errors:** `400 LoginInvalid` (email or password missing), `401 LoginFailed` (wrong email or password, or the user is disabled).

**Note:** A service key for setup and review, so that a program does not need to sign in every 8 hours, is planned.

## Client ID and secret (OAuth 2.0) — planned

**Important:** A client ID and secret flow (OAuth 2.0 `client_credentials`, a token endpoint and Bearer tokens) is **not available in Bold IDP v1.0.0**. Use the API key, with HMAC signing, as described above.

This section will document the flow when it is released: creating a client, requesting a token, token lifetime and scopes, and using `Authorization: Bearer` on upload requests.
