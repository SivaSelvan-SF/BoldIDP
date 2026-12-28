---
title: "Quick Start"
description: "Take one document from upload to approved data in about 10 minutes."
---

The steps at a glance:

![The five Quick Start steps: sign in, upload, follow the processing, review and approve, get the data out.](../../assets/flow-quick-start.svg)

## Before you start

- A Bold IDP account. If you received an invitation email, follow [Accept your invitation](./user-guide/getting-started#accept-your-invitation) first.
- A role that can upload documents and one that can review them, such as **Document Processor** and **Manual Review Operator**. Ask your administrator if the **Review** menu is missing.
- At least one active **schema** for your document type, such as Invoice. Your administrator sets these up under **Administration › Schemas**.
- A sample PDF, JPG or PNG file of that document type.

## Step 1: Sign in

1. Open the Bold IDP address your administrator gave you, for example `https://idp.yourcompany.com`.
2. Enter your **Email** and **Password**, then click **Sign in**.
3. The **Home** page opens. It shows today's numbers, the processing pipeline and documents that need attention.

![The Bold IDP Home page: Schemas card, key figures, an upload area and the processing pipeline.](../../assets/screenshots/home.png)

**Tip:** Forgot your password? Click **Forgot Password?** on the sign-in page. See [Reset a forgotten password](./user-guide/getting-started#reset-a-forgotten-password).

## Step 2: Upload a document

1. In the left menu, click **Documents**, then click **Upload**.
2. Drag your file into the **Drag & Drop Files** area, or click it to browse. You can add up to 20 files at once.
3. Click **Upload 1 Document**.
4. When the upload finishes, the **Documents** list opens by itself with your file at the top, showing **Processing**. (If a file fails, you stay on the upload page with the reason. Fix it and try again, or click **Go to Repository**.)

![The Upload Documents page. Numbers match the steps: 2, the drop area; 3, Upload 1 Document.](../../assets/screenshots/quick-start-upload.png)

**Note:** Processing continues on the server. You can close the page or upload more files while it runs.

## Step 3: Follow the processing

1. In the **Documents** list, find your file. The **Status** column shows where it is, for example **Processing**, **Review Required** or **Completed**.
2. Click the file name to open the **Document viewer**. The original document is shown next to the extracted fields.
3. When processing finishes, the document is either:

   - **Auto-approved**: every field passed the checks with enough confidence. Go to Step 5.
   - **Review Required**: a reviewer needs to check it. Continue with Step 4. You can click **Open Review** on this page to go straight there.

![The Documents list. Numbers match the steps: 1, the Status column; 2, the file name.](../../assets/screenshots/quick-start-documents-list.png)

## Step 4: Review and approve

1. In the left menu, click **Review**. The **Review queue** lists documents waiting for a person, with their schema and confidence.
2. Open your document. The **Review workspace** shows the page on one side and the extracted fields on the other. Fields that need attention are highlighted.
3. Click a field to see where its value was found on the page. Correct any wrong value, and fill in required fields that are empty. **Approve** stays off until every required field is done.
4. Click **Approve**. The document is approved at once and the **Review queue** opens again. To reject the document instead, click **Reject** and give a reason.

![The review workspace. Numbers match the steps: 3, a field in the Extraction Fields panel; 4, Approve.](../../assets/screenshots/quick-start-review-workspace.png)

**Important:** While you have a document open, it is locked to you so that two people do not edit it at the same time. Other reviewers see who has it open.

## Step 5: Get the data out

When the document is approved, Bold IDP sends its data to every destination your administrator has set up, such as a database, folder, SFTP server or HTTP endpoint.

1. Open the document from the **Documents** list. The export status shows whether delivery succeeded.
2. If an export failed, click **Retry Export** after the cause is fixed.
3. To get the data yourself, use the export options on the document to download it as a file.

Administrators can see every delivery under **Integrations › Deliveries**.

## Next steps

- [Import from email](./user-guide/integrations/email-sources): Bring in attachments from Microsoft 365, Gmail or IMAP mailboxes automatically.
- [Create a schema](./admin-guide/schemas#schema-catalog): Define a new document type and its fields.
- [Use the API](./api/overview): Send documents from your own applications.
