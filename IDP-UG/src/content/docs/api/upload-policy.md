---
title: "Upload policy and limits"
description: "What the API accepts, and how much."
---

## Files

| Rule | Value |
|---|---|
| File types | PDF, JPG/JPEG, PNG (checked from the file content, not only the name) |
| File size | Set per API source, 1–100 MB; 50 MB by default |
| Files per request | 1 to 20, in form fields named `file` |
| Pages per document | 500 by default (server setting, up to 2,000) |
| Request size | About 101 MB in total |
| Unreadable files | Empty, damaged or password-protected files are refused |

## Fields

| Field or header | Rule |
|---|---|
| `externalReference` (form field) | Optional, up to 200 characters. Your own ID, returned in every response. |
| `Idempotency-Key` (header) | Optional, up to 100 characters. Remembered for 7 days. |

## Rate limits

| Limit | Default |
|---|---|
| Requests per source per minute | 60 |
| Requests per source per day | 10,000 |
| Requests for all sources per minute | 300 |
| Failed authentications before blocking | 20 within 5 minutes; the caller is then blocked for 15 minutes |
| Monthly pages | No limit unless your administrator sets one |

Limits are set by your administrator, so your installation may differ. When you hit one, the response is `429` with a `Retry-After` header in seconds.
