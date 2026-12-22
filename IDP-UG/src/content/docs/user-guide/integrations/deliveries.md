---
title: "Deliveries"
description: "Track every document sent to an external system, and find failed deliveries."
---

## Open Deliveries

Go to **Integrations › Deliveries**.

<!-- Screenshot: Deliveries page -->

## Delivery monitoring

The top of the page shows the **Success rate**, the number of **Exports**, **Succeeded**, **Failed** and **Retries**, and the **Avg delivery** time. **Connector health** lists each destination with its **Last success** and **Last failure**.

## The deliveries list

| Column | Meaning |
|---|---|
| **Document** | The document that was sent. |
| **Destination** | Where it was sent. |
| **Status** | Succeeded, failed or pending. |
| **Attempts** | How many tries it took. |
| **Created** / **Updated** | When the delivery started and last changed. |

Use **Filter by status** to show only failures. Click **View details** to see each attempt's request and response.

To send a failed delivery again, fix the cause and click **Retry Export** on the document. See [Export after approval](../export).
