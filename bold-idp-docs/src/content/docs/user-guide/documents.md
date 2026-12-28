---
title: "Documents"
description: "Upload documents, find them in the Documents list, follow them in the viewer, and reprocess, retry or delete them."
---

## Upload documents

Upload PDF and image files from your computer for processing.

### Supported files

| Limit | Value |
|---|---|
| Formats | PDF, JPG, PNG |
| Files per upload | Up to 20 |

### Upload files

1. In the menu, click **Documents**, then click **Upload**. You can also drop files on the **Upload documents** area of the Home page.
2. Drag files onto **Drag & Drop Files**, or click the area to choose files.
3. Check the **Selected files** list. Files that are too large or of another type are marked as invalid and are not uploaded.
4. Click **Upload N Documents**.
5. Each file shows **Uploading**, then **Processing**. Processing has started in the background, and the document moves to review when it is ready.

![The Upload Documents page. Numbers match the steps: 2, the drop area; 3, the selected file; 4, Upload 1 Document.](../../../assets/screenshots/upload-documents.png)

### After the upload

- When every file uploaded, Bold IDP opens the **Documents** list so you can follow them.
- If some files failed, they stay in the list with the reason. Click **Retry N Failed** to send them again.
- Click **Upload More** to start a new set.

**Tip:** You do not need to choose a document type. Bold IDP classifies each file against the active schemas.

To bring documents in automatically, set up an [integration source](./integrations/overview).

## Documents list

Find any document, see where it is in processing, and act on one or many at once.

### Open the list

In the menu, click **Documents**. The list shows every document you can see, newest first.

![The Documents list with its status tabs, search box and filters.](../../../assets/screenshots/documents-list.png)

### Columns

| Column | Meaning |
|---|---|
| **Name** | The file name. Click it to open the [Document viewer](#document-viewer). |
| **Type** / **Schema** | The document type and the schema it was classified as. |
| **Source** | Where it came from: Upload, Email, Folder, SFTP or API. |
| **Status** | Processing, Review Required, In Review, Completed, Rejected, Failed or Reprocessing. |
| **Export** | Whether the approved data was delivered: exported, failed, or **No export**. |
| **Created** / **Updated** | When the document arrived and last changed. |

A **Completed** document also shows who approved it: **Auto-approved** (every field met its confidence threshold) or **Approved by** a reviewer.

### Search and filter

- Use **Search by name, type, schema or ID** to find a document.
- Use the status tabs and the filters for schema, source, type and export status. Click **Clear Filters** to start again.
- Click **Export List** to download the filtered list.

### Act on several documents

1. Tick the documents, or tick the header box to select every document on the page.
2. The bar at the bottom shows how many are selected. Click **Delete** to delete them, or **Clear Selection**.

See [Reprocess, retry export and delete](#reprocess-retry-export-and-delete).

## Document viewer

See the original document next to its extracted data, its confidence and its full history.

### Open a document

In the **Documents** list, click the document name.

![The document viewer: document details at the top, the page on the left and the extraction results on the right.](../../../assets/screenshots/document-viewer.png)

### What the viewer shows

| Area | What it shows |
|---|---|
| **Document Details** | Schema, type, pages, created date, **Classification Confidence** and **Extraction Confidence**. |
| **Document** | The original pages. Zoom and page through them. |
| **Extracted fields** | Every field and table with its value and confidence. Fields under their threshold are marked **Low Field Confidence**. |

- Click a field to locate its value on the page.
- Use **Search fields…** to find a field by name or value.
- Click **View History** to see every processing step, and **View Review Record** for the review audit.
- Click **Download** to get the original file. Use the export menu to download the data as **JSON**, **XML**, **CSV** or **Excel**.

**Note:** While processing runs, the viewer shows **Extraction in progress** and updates by itself when the results are ready.

## Reprocess, retry export and delete

Run a document through processing again, resend its data, or remove it.

### Reprocess a document

Reprocess runs OCR, classification and extraction again, for example after a schema was improved. It is offered for documents in review and documents whose processing failed.

1. Open the document, or find it in the **Documents** list, and click **Reprocess**.
2. Confirm in the **Reprocess Document** dialog.
3. The document shows **Reprocessing** until it has fresh results and, if needed, a new review.

### Retry a failed export

When delivery to a destination failed, the document's export status shows it, and the action becomes **Retry Export**. Fix the cause first, for example an expired destination password, then click **Retry Export**. Auto-approved documents can be retried the same way.

See every attempt under [Deliveries](./integrations/deliveries), or in the document's export details.

### Delete documents

Deleting removes the document's file and extracted data. The audit trail of what happened to it is kept.

1. Open the document and click **Delete**, or select several documents in the list and click **Delete** in the selection bar.
2. Read the summary, tick **I understand this cannot be undone**, and confirm.
3. A notice tells you how many were deleted and why any were skipped.

**Important:** Documents that are still **Processing** or just **Uploaded** cannot be deleted. Wait until processing finishes.

**Caution:** Deleting cannot be undone. Data that was already exported to a destination is not removed from that system.

You need the permission to upload and view documents to delete them.
