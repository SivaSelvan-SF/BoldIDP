---
title: "Quick Start"
description: "Take one document from upload to approved data in about 10 minutes."
---

## Before you start

- A Bold IDP account. If you received an invitation email, follow [Accept an invitation](./user-guide/accept-invitation) first.
- A role that can upload documents and one that can review them, such as **Document Processor** and **Manual Review Operator**. Ask your administrator if the **Review** menu is missing.
- At least one active **schema** for your document type, such as Invoice. Your administrator sets these up under **Administration › Schemas**.
- A sample PDF, JPG or PNG file of that document type, up to 50 MB.

## Step 1: Sign in

1. Open the Bold IDP address your administrator gave you, for example `https://idp.yourcompany.com`.
2. Enter your **Email** and **Password**, then click **Sign in**.
3. The **Home** page opens. It shows today's numbers, the processing pipeline and documents that need attention.

<!-- Screenshot: Home page after sign-in -->

**Tip:** Forgot your password? Click **Forgot password?** on the sign-in page. See [Sign in and passwords](./user-guide/sign-in).

## Step 2: Upload a document

1. In the left menu, click **Documents**, then click **Upload**.
2. Drag your file into the **Drag & Drop Files** area, or click it to browse. You can add up to 20 files at once.
3. Click **Upload 1 Document**.
4. When the file shows **Processing**, the upload is complete. Click **Go to Repository** to return to the **Documents** list.

<!-- Screenshot: Upload Documents page with one file selected -->

**Note:** Processing continues on the server. You can close the page or upload more files while it runs.

## Step 3: Follow the processing

1. In the **Documents** list, find your file. The **Status** and **Progress** columns show where it is: OCR, classification, extraction and validation.
2. Click the file name to open the **Document viewer**. The original document is shown next to the extracted fields.
3. When processing finishes, the document is either:

   - **Auto-approved**: every field passed the checks with enough confidence. Go to Step 5.
   - **Waiting for review**: a reviewer needs to check it. Continue with Step 4.

<!-- Screenshot: Documents list with the uploaded file and its status -->

## Step 4: Review and approve

1. In the left menu, click **Review**. The **Review queue** lists documents waiting for a person, with their schema and confidence.
2. Open your document. The **Review workspace** shows the page on one side and the extracted fields on the other. Fields that need attention are highlighted.
3. Click a field to see where its value was found on the page. Correct any wrong value.
4. Click **Approve**. To reject the document instead, click **Reject** and give a reason.

<!-- Screenshot: Review workspace with the document and its fields -->

**Important:** While you have a document open, it is locked to you so that two people do not edit it at the same time. Other reviewers see who has it open.

## Step 5: Get the data out

When the document is approved, Bold IDP sends its data to every destination your administrator has set up, such as a database, folder, SFTP server or HTTP endpoint.

1. Open the document from the **Documents** list. The export status shows whether delivery succeeded.
2. If an export failed, click **Retry Export** after the cause is fixed.
3. To get the data yourself, use the export options on the document to download it as a file.

Administrators can see every delivery under **Integrations › Deliveries**.

## Next steps

- [Import from email](./user-guide/integrations/email-sources): Bring in attachments from Microsoft 365, Gmail or IMAP mailboxes automatically.
- [Watch a folder](./user-guide/integrations/watched-folders): Import files that scanners save to a folder on the server.
- [Create a schema](./admin-guide/schemas/catalog): Define a new document type and its fields.
- [Use the API](./api/overview): Send documents from your own applications.
