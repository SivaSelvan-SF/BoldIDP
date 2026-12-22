---
title: "Batch uploads"
description: "Send up to 20 files in one request."
---

## Request

Repeat the `file` form field, up to 20 times. Each file becomes its own document. The optional `externalReference` and `Idempotency-Key` apply to the whole request.

```bash
curl -X POST "https://idp-api.example.com/api/v1/inbound/src_XXXXXXXXXXXXXXXXXXXXXXXX" \
  -H "X-Api-Key: $BOLDIDP_API_KEY" \
  -H "Idempotency-Key: BATCH-2026-12-17-01" \
  -F "file=@invoice1.pdf" \
  -F "file=@invoice2.pdf" \
  -F "externalReference=BATCH-2026-12-17-01"
```

## Response

`202 Accepted` with one item per file:

```json
{
  "status": "Queued",
  "externalReference": "BATCH-2026-12-17-01",
  "receivedAt": "2026-12-17T10:15:30Z",
  "items": [
    { "documentId": "…", "status": "Queued", "originalFileName": "invoice1.pdf", "statusUrl": "…" },
    { "documentId": "…", "status": "Queued", "originalFileName": "invoice2.pdf", "statusUrl": "…" }
  ]
}
```

## All or nothing

Every file is checked before any is stored. If one file is too large, of the wrong type, unreadable or over the page limit, the whole request is refused with the matching error, and no document is created. Fix or remove that file and send the request again.

**Note:** ZIP archives are not accepted. Send the files themselves.
