---
title: "Errors and rate limits"
description: "Every error the inbound API returns, and what to do about it."
sidebar:
  badge:
    text: "Updated"
    variant: "note"
---

## Error format

Errors use `application/problem+json`. Use the `code` value in your logic; the `detail` text is for people.

```json
{
  "status": 413,
  "title": "FileTooLarge",
  "detail": "\"scan.pdf\" is larger than the size limit for this source.",
  "instance": "/api/v1/inbound/src_…",
  "code": "FileTooLarge"
}
```

## Error codes

| HTTP | code | Cause | What to do |
|---|---|---|---|
| 400 | `FileMissing` | No file, more than 20 files, or not multipart/form-data. | Send 1–20 files in form fields named `file`. |
| 400 | `InvalidField` | Idempotency-Key over 100 or externalReference over 200 characters. | Shorten the value. |
| 401 | `ApiKeyMissing` | No `X-Api-Key` header. | Add the header. |
| 401 | `ApiKeyInvalid` | Wrong, revoked or expired key, or a key for another source. | Check the key and the endpoint. |
| 401 | `SignatureMissing` | Signing is required but a header is missing. | Send `X-Timestamp` and `X-Signature`. |
| 401 | `SignatureExpired` | Timestamp more than 300 seconds from the server clock. | Synchronise your clock; sign just before sending. |
| 401 | `SignatureInvalid` | The signature does not match. | Sign the exact bytes sent, with the full secret, as lowercase hex. |
| 403 | `IpNotAllowed` | Caller address not in the allowed list. | Ask the administrator to add your address. |
| 403 | `SourceDisabled` | The source is disabled. | Ask the administrator to enable it. |
| 403 | `QuotaExceeded` | The monthly page limit is reached. | Wait for next month or ask for a higher limit. |
| 404 | `DocumentNotFound` | No such document for this source. | Check the document ID and source. |
| 409 | `IdempotencyConflict` | The key was already used with different files. | Use a new Idempotency-Key. |
| 413 | `FileTooLarge` | A file is over the source's size limit. | Send a smaller file. |
| 415 | `UnsupportedFileType` | A file is not PDF, JPG or PNG. | Convert the file. |
| 422 | `FileUnreadable` | A file is empty, damaged or password-protected. | Send a readable, unprotected file. |
| 422 | `PageLimitExceeded` | A document has more pages than allowed. | Split the document. |
| 429 | `RateLimited` | Too many requests, or blocked after failed authentications. | Wait for `Retry-After` seconds. |
| 503 | `ServiceUnavailable` | The document could not be stored. | Retry later with the same Idempotency-Key. |

## Errors from setup and review requests

These requests also answer with `application/problem+json`. Here the code is in `title` (there is no separate `code` field). A `403` has an empty body.

| HTTP | code or title | Cause | What to do |
|---|---|---|---|
| 400 | `LoginInvalid` | Email or password missing. | Send both. |
| 401 | `LoginFailed` | Wrong email or password, or the user is disabled. | Check the details. |
| 401 | `NotSignedIn` | No token, or the token expired after 8 hours. | Sign in again. |
| 403 | Forbidden | The user's role does not allow this. | Use a user with the right role. |
| 400 | `InvitationInvalid` | Invitation link wrong, used or expired, or a bad password. | Get a new link. |
| 400 | `PasswordResetInvalid` | Reset link wrong, used or expired, or a bad password. | Ask for a new reset. |
| 400 | `UserInvalid` | A user field is missing or wrong, or the email is already used. | Read `errors` and fix the field. |
| 404 | `UserNotFound` | No user with that ID. | Check the ID. |
| 409 | `UserConflict` | For example, resending an invitation to a user who is already active. | Check the user's status. |
| 400 | Validation Error | A review request field is wrong, or the body has an unknown field. | Send only the documented fields. |
| 404 | Not Found | No review with that ID. | Check the ID. |
| 409 | State Conflict | The review is not locked, changed since you read it, or is already decided. | Lock it and use the latest `rowVersion`. |
| 422 | `ReviewIncomplete` | Required fields are empty or not checked. | Fix the fields in `errors`. |
| 422 | `ValidationRulesFailed` | A schema rule fails. | Fix the value. |
| 423 | Review Locked | Someone else holds the lock. | Wait, then try again. |

## Retrying

- Retry `429` after the `Retry-After` seconds, and `503` after a short wait, with exponential back-off.
- Always retry with the same `Idempotency-Key`, so nothing is imported twice.
- Do not retry `4xx` errors other than `429` without changing the request.
- Repeated authentication failures (20 in 5 minutes by default) block the caller for 15 minutes, so fix credentials before retrying.

Rejected requests appear in the API source's **Requests** list and in the audit log, which helps administrators find the cause.
