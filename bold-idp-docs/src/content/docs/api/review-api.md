---
title: "Review documents through the API"
description: "List documents that need checking, correct fields, and approve or reject them without the web app."
sidebar:
  badge:
    text: "New"
    variant: "success"
---

When Bold IDP is not sure about a document, it sends it to **review**. A person checks it, fixes fields if needed, and approves or rejects it. These are the same requests the web app uses.

**Who can do it:** **Manual Review Operator**, **Processing Supervisor** or **Tenant Administrator**. Assigning reviews to other people needs Processing Supervisor or Tenant Administrator. Every request needs a sign-in token. See [Sign in for setup and review](./authentication#sign-in-for-setup-and-review).

## The steps

1. List the reviews.
2. Open one review (read its fields).
3. Lock it, so nobody else changes it at the same time.
4. Approve it (with any corrections) or reject it.
5. Unlock it, if you stop without deciding.

| Step | Request |
|---|---|
| List | `GET /api/v1/reviews` |
| Open | `GET /api/v1/reviews/{reviewId}/workspace` |
| Lock | `POST /api/v1/reviews/{reviewId}/lock` |
| Keep the lock | `POST /api/v1/reviews/{reviewId}/lock/heartbeat` |
| Save without deciding | `POST /api/v1/reviews/{reviewId}/draft` |
| Approve | `POST /api/v1/reviews/{reviewId}/approve` |
| Reject | `POST /api/v1/reviews/{reviewId}/reject` |
| Unlock | `POST /api/v1/reviews/{reviewId}/unlock` |

## 1. List the reviews

```http
GET /api/v1/reviews?status=NeedsReview&page=1&pageSize=10
Authorization: Bearer <token>
```

Optional filters: `status`, `reason`, `assignedTo`, `search`, `updatedFrom`, `updatedTo`, `sortBy` (`updatedAt`, `issueCount`, `confidence`, `documentName`) and `sortDirection`. `pageSize` can be up to 100.

**Status values:** `NeedsReview`, `InReview`, `Approved`, `Rejected`, `Superseded`.

**Response:**

```json
{
  "items": [
    {
      "reviewId": "…",
      "documentName": "fabrikam-invoice.pdf",
      "documentType": "Invoice",
      "schemaName": "Invoice Processing",
      "reviewReason": "LowConfidence",
      "issueCount": 2,
      "confidence": 0.93,
      "reviewStatus": "NeedsReview",
      "updatedAt": "2026-12-28T09:10:00Z"
    }
  ],
  "totalCount": 1,
  "page": 1,
  "pageSize": 10,
  "hasMore": false
}
```

`confidence` here is a number from 0 to 1 (0.93 means 93%).

## 2. Open a review

```http
GET /api/v1/reviews/{reviewId}/workspace
Authorization: Bearer <token>
```

The response has:

- `review`: the document, schema, status and reason.
- `fields`: each field with `fieldId`, `fieldName`, `fieldValue`, `confidence`, `validationStatus` and `required`.
- `approval`: `canApprove`, and `blockers`, the fields that still stop approval.
- `summary`: counts of checked, missing and changed fields.

`review.rowVersion` shows the current version. It changes every time the review changes, so always send the **latest** one you received.

## 3. Lock the review

```http
POST /api/v1/reviews/{reviewId}/lock
Authorization: Bearer <token>
Content-Type: application/json

{ "newSession": true }
```

The body is optional.

**Response:** who holds the lock, when it ends, a new `rowVersion`, a `sessionId` and a `lockGeneration`. The status becomes `InReview`.

**Important:** Locking changes the `rowVersion`. Use the one from the lock reply, not the one from step 2. Send `sessionId` and `lockGeneration` with the next requests.

- The lock lasts **90 seconds**. Keep it by calling heartbeat about every **30 seconds**:

  ```http
  POST /api/v1/reviews/{reviewId}/lock/heartbeat
  Content-Type: application/json

  { "sessionId": "…", "lockGeneration": 1, "userActive": true }
  ```

- After **20 minutes** with no activity, the lock is released.
- If someone else holds the lock, you get `423 Review Locked`, with `lockedByName`.

## 4a. Approve

Send any corrected fields in `modifiedFields`. Use `"action": "Validate"` to confirm a value as it is, or `"Correct"` with a new value.

```http
POST /api/v1/reviews/{reviewId}/approve
Authorization: Bearer <token>
Content-Type: application/json

{
  "modifiedFields": [
    { "fieldId": "…", "fieldValue": "INV-10045", "action": "Correct" },
    { "fieldId": "…", "fieldValue": "2026-12-01", "action": "Validate" }
  ],
  "notes": "Fixed the invoice number.",
  "rowVersion": "…",
  "sessionId": "…",
  "lockGeneration": 1
}
```

If you saved a draft first, use the `rowVersion` from the draft reply.

**Response:** `200 OK` with `reviewStatus: "Approved"`. The data then goes to the document type's destinations.

**Common errors:**

| HTTP | Meaning | What to do |
|---|---|---|
| 409 | The review is not locked (status is still `NeedsReview`), or someone changed it since you read it. | Lock it first, then use the latest `rowVersion`. |
| 422 `ReviewIncomplete` | Required fields are empty or not checked. | Fill the fields listed in `errors`, for example `fields[TotalAmount]`. |
| 422 `ValidationRulesFailed` | A schema rule fails. | Fix the value, or (if allowed) send `overrideReason`. |
| 423 | Someone else holds the lock. | Wait, or ask them to leave the review. |

## 4b. Reject

Only `reason` is needed. An empty reason gives `400 Validation Error`.

```http
POST /api/v1/reviews/{reviewId}/reject
Authorization: Bearer <token>
Content-Type: application/json

{ "reason": "Not an invoice", "notes": "", "rowVersion": "…", "sessionId": "…", "lockGeneration": 1 }
```

## 5. Unlock

If you stop without approving or rejecting:

```http
POST /api/v1/reviews/{reviewId}/unlock
Content-Type: application/json

{ "sessionId": "…", "reason": "exit" }
```

**Response:** `204`. The status goes back to `NeedsReview`. `reason` must be `exit`, `logout`, `pageClose` or `admin`.

## More review requests

| Request | What it does |
|---|---|
| `POST /api/v1/reviews/{reviewId}/draft` | Save corrections without deciding. Same body as approve, without `overrideReason`. |
| `POST /api/v1/reviews/{reviewId}/validate` | Run the schema rules on unsaved changes. Saves nothing. |
| `POST /api/v1/reviews/{reviewId}/schema` | Choose the document type, with `schemaName`. |
| `GET /api/v1/reviews/stats` | Counts for the review queue. |
| `GET /api/v1/reviews/{reviewId}/history` | What happened to the review. |
| `GET /api/v1/reviews/reviewers` | People a review can be assigned to. Needs Processing Supervisor or Tenant Administrator. |
| `POST /api/v1/reviews/{reviewId}/assign` | Assign: `reviewerId`, `notes`, `rowVersion`. |
| `POST /api/v1/reviews/{reviewId}/reassign` | Reassign: `toReviewerId`, `reason`, `notes`, `rowVersion`. |

**Note:** Request bodies must contain only the fields shown. An unknown field gives `400 Validation Error`.
