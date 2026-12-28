---
title: "Users and passwords through the API"
description: "Invite users, let them set a password, and reset passwords without the web app."
sidebar:
  badge:
    text: "New"
    variant: "success"
---

Use these requests when you run only the server image and have no web app. Every request here needs a sign-in token. See [Sign in for setup and review](./authentication#sign-in-for-setup-and-review).

| Task | Who can do it | Request |
|---|---|---|
| List users | Tenant Administrator | `GET /api/v1/admin/users` |
| Invite a user | Tenant Administrator | `POST /api/v1/admin/users` |
| Get an invitation link | Tenant Administrator | `POST /api/v1/admin/users/{id}/invitation-link` |
| Check an invitation | Anyone with the link | `POST /api/v1/auth/invitations/inspect` |
| Set a password from an invitation | Anyone with the link | `POST /api/v1/auth/invitations/accept` |
| Ask for a password reset | Anyone | `POST /api/v1/auth/forgot-password` |
| Reset a password | Anyone with the link | `POST /api/v1/auth/reset-password` |
| Disable or enable a user | Tenant Administrator | `POST /api/v1/admin/users/{id}/disable` or `/enable` |

## Invite a user

Creates the user and sends an invitation email (if email is set up).

```http
POST /api/v1/admin/users
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Priya Raman",
  "email": "priya@example.com",
  "roles": [
    { "role": "ManualReviewOperator", "allSchemas": true, "schemaIds": [] }
  ]
}
```

**Role values:** `TenantAdmin`, `SchemaDesigner`, `DocumentProcessor`, `ManualReviewOperator`, `ProcessingSupervisor`.

To limit a role to some document types, set `"allSchemas": false` and list the schema IDs. Get the IDs from `GET /api/v1/admin/users/schema-options`.

**Response:** `201 Created` with the user.

```json
{
  "id": "6f1c…",
  "name": "Priya Raman",
  "email": "priya@example.com",
  "status": "Invited",
  "roles": [{ "role": "ManualReviewOperator", "allSchemas": true, "schemaIds": [] }],
  "invitationExpiresOn": "2027-01-04T09:00:00Z",
  "invitationDelivery": "NotConfigured"
}
```

`invitationDelivery` is `NotConfigured` when email is not set up. Then get the link yourself (next step). The invitation is valid for 14 days.

**Common errors:** `400 UserInvalid`. The `errors` list says what is wrong, for example a missing name, no role, or `Email already exists in this tenant`.

## Get the invitation link yourself

Use this when email is not set up, or the email did not arrive.

```http
POST /api/v1/admin/users/{id}/invitation-link
Authorization: Bearer <token>
```

**Response:**

```json
{ "acceptUrl": "https://idp.example.com/accept-invitation?token=…", "expiresOn": "2027-01-04T09:00:00Z" }
```

Send the link to the user in a safe way. The `token` value in the link is what the next two requests need.

**Note:** The link points to the web app page. With the server image alone, take the `token` from the link and use the requests below.

## Check an invitation

No sign-in needed.

```http
POST /api/v1/auth/invitations/inspect
Content-Type: application/json

{ "token": "<token from the link>" }
```

**Response:** the invitation status, the user's name and email, and when it expires.

```json
{ "status": "Valid", "name": "Priya Raman", "email": "priya@example.com", "expiresOn": "2027-01-04T09:00:00Z" }
```

A wrong or used link gives `"status": "Invalid"` with empty name and email.

## Set a password from an invitation

No sign-in needed. After this, the user can sign in.

```http
POST /api/v1/auth/invitations/accept
Content-Type: application/json

{ "token": "<token from the link>", "password": "<new password>", "confirmPassword": "<new password>" }
```

**Password rule:** at least 8 characters, with a letter and a number.

**Response:** `200 OK` with `{ "email": "priya@example.com" }`.

**Common errors:** `400 InvitationInvalid`. The `detail` says why: the link is wrong, used or expired, `Passwords do not match.`, or the password breaks the rule. For a bad link, ask the administrator for a new one.

## Forgotten passwords

1. Ask for a reset. The answer is always `202 Accepted`, so nobody can learn which emails exist.

   ```http
   POST /api/v1/auth/forgot-password
   Content-Type: application/json

   { "email": "priya@example.com" }
   ```

2. Or, as Tenant Administrator, get the reset link yourself: `POST /api/v1/admin/users/{id}/password-reset-link`. It returns `{ "acceptUrl", "expiresOn" }`. A reset link is valid for 24 hours.
3. Optional: check the link with `POST /api/v1/auth/password-reset/inspect` and `{ "token": "…" }`.
4. Set the new password:

   ```http
   POST /api/v1/auth/reset-password
   Content-Type: application/json

   { "token": "<token from the link>", "password": "<new password>", "confirmPassword": "<new password>" }
   ```

   **Response:** `200 OK` with `{ "email": "…" }`. **Common error:** `400 PasswordResetInvalid`.

## Other user requests

| Request | What it does |
|---|---|
| `GET /api/v1/admin/users/{id}` | Read one user. |
| `PUT /api/v1/admin/users/{id}` | Change name, email, roles or status. Body: `name`, `email`, `roles`, `status`. |
| `POST /api/v1/admin/users/{id}/resend-invitation` | Send the invitation email again. Only for users who are still `Invited`; otherwise `409 UserConflict`. |
| `POST /api/v1/admin/users/{id}/reset-password` | Send a reset email. Returns `delivery` and `expiresOn`. |
| `DELETE /api/v1/admin/users/{id}` | Delete the user. Returns `204`. |

**Common errors:** `404 UserNotFound`, `409 UserConflict`.

**Note:** In these replies the error code is in `title`, for example `"title": "UserInvalid"`. A `403` (role not allowed) has an empty body.
