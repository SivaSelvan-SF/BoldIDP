---
title: "Set up an API source through the API"
description: "Create, change, rotate and turn off API sources without the web app."
sidebar:
  badge:
    text: "New"
    variant: "success"
---

An **API source** gives an application its own upload endpoint and API key. Normally an administrator creates it in **Integrations › REST API**. With the server image alone, use these requests.

**Who can do it:** reading needs a role with access to Integrations. Creating and changing needs **Schema Designer** or **Tenant Administrator**. Every request needs a sign-in token. See [Sign in for setup and review](./authentication#sign-in-for-setup-and-review).

| Task | Request |
|---|---|
| List sources | `GET /api/v1/api-sources` |
| Read one source | `GET /api/v1/api-sources/{id}` |
| Create a source | `POST /api/v1/api-sources` |
| Change a source | `PUT /api/v1/api-sources/{id}` |
| New API key | `POST /api/v1/api-sources/{id}/api-key/regenerate` |
| Turn signing on or off | `POST /api/v1/api-sources/{id}/signing/enable` or `/disable` |
| Turn the source off or on | `POST /api/v1/api-sources/{id}/disable` or `/enable` |
| See recent requests | `GET /api/v1/api-sources/{id}/requests?limit=100` |
| Delete a source | `DELETE /api/v1/api-sources/{id}` |

## Create a source

```http
POST /api/v1/api-sources
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Accounts payable app",
  "description": "Invoices from the AP system",
  "signingEnabled": true
}
```

`name` must be 3 to 100 characters.

Optional fields:

- `maxFileSizeMb`: the largest file allowed. Leave it out to use the default.
- `allowedIpRanges`: the addresses allowed to call the endpoint.

**Response:** `201 Created`.

```json
{
  "source": {
    "id": "…",
    "publicId": "src_XXXXXXXXXXXXXXXXXXXXXXXX",
    "name": "Accounts payable app",
    "endpointPath": "/api/v1/inbound/src_XXXXXXXXXXXXXXXXXXXXXXXX",
    "enabled": true,
    "signingEnabled": true
  },
  "apiKey": "bdi_…",
  "hmacSecret": "bdi_hs_…"
}
```

**Important:** The `apiKey` and `hmacSecret` are shown **only once**. Save them in a vault now. Bold IDP keeps only a hash.

Give the application the endpoint, the key and (if signing is on) the secret. Then follow [Upload a document](./upload-document).

## Change a source

```http
PUT /api/v1/api-sources/{id}
Authorization: Bearer <token>
Content-Type: application/json

{ "name": "Accounts payable app", "description": "…", "maxFileSizeMb": 20, "allowedIpRanges": ["203.0.113.0/24"] }
```

## Get a new API key

```http
POST /api/v1/api-sources/{id}/api-key/regenerate
Authorization: Bearer <token>
Content-Type: application/json

{ "gracePeriod": "OneDay" }
```

`gracePeriod` is how long the old key keeps working: `None`, `OneHour`, `OneDay` (default) or `SevenDays`.

**Response:** the source and the new key in `value`. It is shown only once.

**Important:** Always send a JSON body, even if it is only `{}` (which uses `OneDay`). With no body, the request fails with `400`.

To stop the old key early: `POST /api/v1/api-sources/{id}/api-key/revoke-previous`.

The HMAC secret works the same way, with the same body: `POST …/hmac-secret/regenerate` with `{ "gracePeriod": "OneDay" }`, and `POST …/hmac-secret/revoke-previous`. More detail: [Rotate and revoke credentials](./rotate-revoke).

## Turn signing on

```http
POST /api/v1/api-sources/{id}/signing/enable
Authorization: Bearer <token>
```

**Response:** the source and the new HMAC secret in `value`, shown only once.

## Turn a source off

```http
POST /api/v1/api-sources/{id}/disable
Authorization: Bearer <token>
```

Uploads then get `403 SourceDisabled`. Use `/enable` to turn it back on. `DELETE` removes the source for good.

## Common errors

| HTTP | Meaning |
|---|---|
| 400 | `ApiSourceInvalid`: a field is wrong, for example the name is not 3 to 100 characters. Or the body is missing on a regenerate request. |
| 401 | Not signed in, or the token expired. Sign in again. |
| 403 | Your role cannot manage integrations. |
| 404 | `ApiSourceNotFound`: no source with that ID. |

Also useful: `GET /api/v1/api-sources/settings` shows the allowed file types, the page limit, the largest file size you can set and the signing time window.
