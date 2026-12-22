---
title: "API source endpoints"
description: "Reference for the inbound upload and status endpoints, with complete signed examples."
sidebar:
  label: "API source endpoints (API key and HMAC)"
---

## Endpoints

| Method and path | Purpose | Auth |
|---|---|---|
| `POST /api/v1/inbound/{sourceId}` | Upload 1–20 files | `X-Api-Key`, plus `X-Timestamp` and `X-Signature` when signing is on |
| `GET /api/v1/inbound/{sourceId}/documents/{documentId}` | Status and extracted fields | `X-Api-Key` |

`sourceId` is the source's public ID, which starts with `src_`. It is part of the endpoint you were given.

## Request headers

| Header | Required | Description |
|---|---|---|
| `X-Api-Key` | Yes | The source's API key. |
| `Content-Type` | Yes (upload) | `multipart/form-data; boundary=…` |
| `Idempotency-Key` | No | Up to 100 characters; makes retries safe for 7 days. |
| `X-Timestamp` | When signing | Unix seconds, within ±300 s. |
| `X-Signature` | When signing | `sha256=<lowercase hex>` of `{timestamp}.` + body. |
| `X-Forwarded-For` | No | Honoured only from proxies your administrator trusts. |

## Form fields

| Field | Description |
|---|---|
| `file` | The document; repeat for up to 20 files. |
| `externalReference` | Optional, up to 200 characters. |

## Complete examples (signed)

Each example reads `BOLDIDP_API_KEY` and `BOLDIDP_HMAC_SECRET` from environment variables. Without signing, leave out the timestamp and signature lines.

### cURL (bash)

```bash
# Signing needs the exact bytes sent, so build the multipart body first.
ENDPOINT="https://idp-api.example.com/api/v1/inbound/src_XXXXXXXXXXXXXXXXXXXXXXXX"
BOUNDARY="boldidp$RANDOM$RANDOM"
{ printf -- '--%s\r\nContent-Disposition: form-data; name="file"; filename="invoice.pdf"\r\nContent-Type: application/pdf\r\n\r\n' "$BOUNDARY"
  cat invoice.pdf
  printf -- '\r\n--%s--\r\n' "$BOUNDARY"; } > body.bin

TS=$(date +%s)
SIG=$( { printf '%s.' "$TS"; cat body.bin; } | openssl dgst -sha256 -hmac "$BOLDIDP_HMAC_SECRET" -hex | sed 's/^.* //')

curl -X POST "$ENDPOINT" \
  -H "X-Api-Key: $BOLDIDP_API_KEY" \
  -H "Idempotency-Key: INV-1001" \
  -H "X-Timestamp: $TS" \
  -H "X-Signature: sha256=$SIG" \
  -H "Content-Type: multipart/form-data; boundary=$BOUNDARY" \
  --data-binary @body.bin
```

### C#

```csharp
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;

var endpoint = "https://idp-api.example.com/api/v1/inbound/src_XXXXXXXXXXXXXXXXXXXXXXXX";
using var form = new MultipartFormDataContent();
var file = new ByteArrayContent(File.ReadAllBytes("invoice.pdf"));
file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
form.Add(file, "file", "invoice.pdf");
form.Add(new StringContent("INV-1001"), "externalReference");

var body = await form.ReadAsByteArrayAsync();   // the exact bytes that are sent
var content = new ByteArrayContent(body);
content.Headers.ContentType = form.Headers.ContentType;
var request = new HttpRequestMessage(HttpMethod.Post, endpoint) { Content = content };
request.Headers.Add("X-Api-Key", Environment.GetEnvironmentVariable("BOLDIDP_API_KEY"));
request.Headers.Add("Idempotency-Key", "INV-1001");

var ts = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(Environment.GetEnvironmentVariable("BOLDIDP_HMAC_SECRET")!));
var signed = Encoding.UTF8.GetBytes(ts + ".").Concat(body).ToArray();
request.Headers.Add("X-Timestamp", ts);
request.Headers.Add("X-Signature", "sha256=" + Convert.ToHexString(hmac.ComputeHash(signed)).ToLowerInvariant());

using var http = new HttpClient();
var response = await http.SendAsync(request);
Console.WriteLine($"{(int)response.StatusCode} {await response.Content.ReadAsStringAsync()}");
```

### Node.js

```javascript
// Node.js 18+
import fs from "node:fs";
import crypto from "node:crypto";

const endpoint = "https://idp-api.example.com/api/v1/inbound/src_XXXXXXXXXXXXXXXXXXXXXXXX";
const form = new FormData();
form.append("file", new Blob([fs.readFileSync("invoice.pdf")], { type: "application/pdf" }), "invoice.pdf");
form.append("externalReference", "INV-1001");

// Serialise once so the signed bytes are the bytes sent.
const encoded = new Request(endpoint, { method: "POST", body: form });
const body = Buffer.from(await encoded.arrayBuffer());
const headers = {
  "Content-Type": encoded.headers.get("content-type"),
  "X-Api-Key": process.env.BOLDIDP_API_KEY,
  "Idempotency-Key": "INV-1001",
};
const ts = Math.floor(Date.now() / 1000).toString();
const sig = crypto.createHmac("sha256", process.env.BOLDIDP_HMAC_SECRET)
  .update(ts + ".").update(body).digest("hex");
headers["X-Timestamp"] = ts;
headers["X-Signature"] = "sha256=" + sig;

const res = await fetch(endpoint, { method: "POST", headers, body });
console.log(res.status, await res.json());
```

### Python

```python
import os, time, hmac, hashlib
import requests

endpoint = "https://idp-api.example.com/api/v1/inbound/src_XXXXXXXXXXXXXXXXXXXXXXXX"
with open("invoice.pdf", "rb") as f:
    req = requests.Request("POST", endpoint,
                           files={"file": ("invoice.pdf", f, "application/pdf")},
                           data={"externalReference": "INV-1001"}).prepare()

req.headers["X-Api-Key"] = os.environ["BOLDIDP_API_KEY"]
req.headers["Idempotency-Key"] = "INV-1001"
ts = str(int(time.time()))
sig = hmac.new(os.environ["BOLDIDP_HMAC_SECRET"].encode(), ts.encode() + b"." + req.body, hashlib.sha256).hexdigest()
req.headers["X-Timestamp"] = ts
req.headers["X-Signature"] = "sha256=" + sig

res = requests.Session().send(req)
print(res.status_code, res.json())
```
