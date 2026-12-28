---
title: "Upload a document"
description: "Send one document, get its ID at once, and read the results when processing is done."
---

## Request

```
POST /api/v1/inbound/{sourceId}
Content-Type: multipart/form-data
X-Api-Key: bdi_…
Idempotency-Key: INV-1001            (optional)
X-Timestamp / X-Signature            (when signing is required)

file=@invoice.pdf
externalReference=INV-1001          (optional)
```

### Example with cURL

```bash
curl -X POST "https://idp.example.com/api/v1/inbound/src_XXXXXXXXXXXXXXXXXXXXXXXX" \
  -H "X-Api-Key: $BOLDIDP_API_KEY" \
  -H "Idempotency-Key: INV-1001" \
  -F "file=@invoice.pdf" \
  -F "externalReference=INV-1001"
```

For a signed request, and examples in C#, Node.js and Python, see [API source endpoints](./api-source-endpoints).

## Response

`202 Accepted`. The document is queued for processing.

```json
{
  "documentId": "3f2a…",
  "status": "Queued",
  "externalReference": "INV-1001",
  "receivedAt": "2026-12-17T10:15:30Z",
  "statusUrl": "/api/v1/inbound/src_…/documents/3f2a…"
}
```

## Idempotency

Send an `Idempotency-Key` so a retried request does not create a second document:

- The same key with the same file(s) within 7 days returns the original response, with the header `Idempotent-Replay: true`.
- The same key with different file(s) returns `409 IdempotencyConflict`.
- After `503 ServiceUnavailable`, retry with the same key.

## Get the status and the data

```bash
curl "https://idp.example.com/api/v1/inbound/src_XXXXXXXXXXXXXXXXXXXXXXXX/documents/{documentId}" \
  -H "X-Api-Key: $BOLDIDP_API_KEY"
```

```json
{
  "documentId": "3f2a…",
  "status": "Completed",
  "stage": "…",
  "externalReference": "INV-1001",
  "receivedAt": "2026-12-17T10:15:30Z",
  "completedAt": "2026-12-17T10:16:05Z",
  "fields": [
    {
      "fieldId": "…",
      "fieldName": "InvoiceNumber",
      "fieldValue": "INV-1001",
      "confidence": 90,
      "pageNumber": 1,
      "boundingBox": { "page": 1, "x": 188.25, "y": 230.25, "width": 91.5, "height": 17.25 },
      "needsReview": false
    }
  ],
  "failure": null
}
```

`fields` is a list, one item per field.

| status | Meaning |
|---|---|
| `Queued` | Received, waiting to start. |
| `Processing` | OCR, classification, extraction or validation is running. |
| `InReview` | Waiting for or in human review. |
| `Completed` | Approved; `fields` holds the extracted data. |
| `Failed` | Processing failed; `failure.code` is `ProcessingFailed`. |
| `Rejected` | A reviewer rejected it; `failure.code` is `RejectedInReview`. |

**Tip:** Poll no more than every few seconds, and stop at `Completed`, `Failed` or `Rejected`. To have the data pushed to you instead, ask your administrator for a REST API [destination](../user-guide/integrations/destinations).
