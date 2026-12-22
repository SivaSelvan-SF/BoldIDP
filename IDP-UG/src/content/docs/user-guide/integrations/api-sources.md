---
title: "API sources"
description: "Give one of your applications its own HTTPS endpoint and credentials to send documents to Bold IDP."
---

## What an API source is

An API source is an endpoint for one sending system, such as your ERP. It has its own API key, optional HMAC signing, allowed IP addresses and limits. Documents it receives show source **API**.

This page covers the screens. Developers who write the sending code should read [API source endpoints](../../api/api-source-endpoints) in the API Integration Guide.

## Create an API source

1. Go to **Integrations › REST API** and click **New REST API source**. You need the Integrations.Manage permission; others can only view.
2. Enter a **Name** (for example *AP Invoice API*) and an optional description.
3. Set **Max file size (MB)**. The default is 50.
4. Optionally list **Allowed IPs**: one IPv4 or IPv6 address or range per line, up to 100. Requests from other addresses are refused.
5. Tick **Require HMAC signature** if callers must sign each request (recommended).
6. Save.

<!-- Screenshot: New REST API source form -->

## Copy the connection details

After saving, the **Source ready** panel shows the **Endpoint**, the **API key** and, with signing on, the **HMAC secret**.

**Important:** The API key and HMAC secret are **shown once**. Copy them now and give them to the integration team through a secure channel. Bold IDP stores only a hash and shows the last four characters afterwards.

The panel also shows the formats and limits, and an **Example request** in cURL, C#, Node.js or Python. The examples read the credentials from environment variables and never contain them.

## Monitor a source

Open a source to see:

- **Accepted, last 24 hours**, **Accepted, last 7 days** and **Rejected, last 24 hours**.
- **Requests**: the last 100 requests with the time, caller IP, HTTP status, result, file, pages, external reference and document. Rejected requests create no document.
- **Endpoint and IDs**: the **Source ID** and the endpoint.

## Rotate or revoke credentials

| Action | Effect |
|---|---|
| **Regenerate** API key or HMAC secret | Creates a new value, shown once. Choose how long the old value keeps working: **None** (stops at once), **1 hour**, **24 hours** (default) or **7 days**. |
| **Revoke now** (previous value) | Ends the grace period early. |
| **Disable** | Refuses all requests with `403 SourceDisabled`. Enable it again at any time. |
| **Turn off request signing** | Callers then need only the API key. |
| **Delete source** | Revokes the API key and HMAC secret at once. Documents already received are kept. |
