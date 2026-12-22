---
title: "Reprocess, retry export and delete"
description: "Run a document through processing again, resend its data, or remove it."
---

## Reprocess a document

Reprocess runs OCR, classification and extraction again, for example after a schema was improved. It is offered for documents in review and documents whose processing failed.

1. Open the document, or find it in the **Documents** list, and click **Reprocess**.
2. Confirm in the **Reprocess Document** dialog.
3. The document shows **Reprocessing** until it has fresh results and, if needed, a new review.

## Retry a failed export

When delivery to a destination failed, the document's export status shows it, and the action becomes **Retry Export**. Fix the cause first, for example an expired destination password, then click **Retry Export**. Auto-approved documents can be retried the same way.

See every attempt under [Deliveries](./integrations/deliveries), or in the document's export details.

## Delete documents

Deleting removes the document's file and extracted data. The audit trail of what happened to it is kept.

1. Open the document and click **Delete**, or select several documents in the list and click **Delete** in the selection bar.
2. Read the summary, tick **I understand this cannot be undone**, and confirm.
3. A notice tells you how many were deleted and why any were skipped.

**Important:** Documents that are still **Processing** or just **Uploaded** cannot be deleted. Wait until processing finishes.

**Caution:** Deleting cannot be undone. Data that was already exported to a destination is not removed from that system.

You need the permission to upload and view documents to delete them.
