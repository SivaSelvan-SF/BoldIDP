---
title: "Destinations"
description: "Send approved document data to a REST API, a database or an SFTP server automatically."
---

## How destinations work

When a document is approved, Bold IDP delivers its data to every destination. Each destination has a field mapping per document schema, so you choose which fields are sent and under what names.

## Add a destination

Go to **Integrations › Destinations** and click **Add REST API**, **Add Database** or **Add SFTP**. The wizard has these steps:

| Type | Steps |
|---|---|
| **REST API** | 1. Connection & Format · 2. Field Mapping · 3. Payload Preview |
| **Database** | 1. Connection · 2. Field Mapping. See [Database destinations](./database-destinations). |
| **SFTP** | 1. Connection · 2. File Format & Naming · 3. Field Mapping · 4. File Preview |

<!-- Screenshot: Destination wizard, REST API connection step -->

### REST API

- Enter the **Destination Name**, the endpoint URL and the HTTP method (POST or PUT).
- Choose the **Authentication Method**: **Bearer Token**, **API Key (Header)** (sent as `X-API-Key`), **Basic Auth**, or **OAuth 2.0 Client Credentials**.
- For each secret, type or paste it, or choose a **Saved secret**.

**Important:** Use an `https://` address. Bold IDP warns you when a client secret would be sent to an `http://` address without encryption.

### SFTP

- Enter the host, port, user name and password or private key, and the target remote directory. Tick **Create folder if it does not exist** if needed.
- Choose the data file format: **JSON**, **XML**, **CSV** or **Excel**.
- Set the **File Naming Pattern**, for example `{docType}_{id}_{date:yyyyMMdd_HHmmss}.{ext}`. The **Evaluated Example** shows the result.
- Tick **Send the original PDF along with the data file** to deliver the document too.

## Map the fields

1. Choose a **Document Schema**. Each schema has its own mapping, and all use this one connection.
2. For each extracted field, choose whether to **Include** it and the output name. Use **Include all** or **Exclude all** to start.
3. Tables and groups are listed below the fields and are mapped the same way.
4. Check the **Payload Preview** or **File Preview**, built from sample data or a real document.
5. Click **Save**.

Files are delivered automatically when a document is approved. See every delivery under [Deliveries](./deliveries).
