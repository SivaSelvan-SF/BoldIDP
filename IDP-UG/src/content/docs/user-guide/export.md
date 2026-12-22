---
title: "Export after approval"
description: "How approved data reaches your systems, and how to check or retry a delivery."
---

## How export works

When a document is approved, by a reviewer or automatically, Bold IDP sends its data to every active [destination](./integrations/destinations) set up for its schema. Each attempt is recorded.

## Check the export status

- The **Export** column in the Documents list and the Review queue shows the latest result.
- Click the export status to open **Export details**: the destination, every attempt with its request and response, the payload snapshot and its hash, and the history.

<!-- Screenshot: Export details drawer -->

## When an export fails

1. Open the export details and read the **Failure** and the response.
2. Fix the cause, for example a wrong password in the destination or an unreachable server.
3. Click **Retry Export** on the document.

## Download the data yourself

In the [Document viewer](./document-viewer), use the export menu to download **JSON**, **XML**, **CSV** or **Excel**.
