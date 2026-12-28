---
title: "Review and approval"
description: "Check documents in the Review queue, correct them in the review workspace, approve or reject them, and follow the export."
---

## Review queue

Documents that need a person wait in the Review queue.

### Open the queue

In the menu, click **Review**. You need the Manual Review Operator, Processing Supervisor or Tenant Administrator role.

![The Review Queue: documents that need review, with type, schema, classification confidence, status and assignee.](../../../assets/screenshots/review-queue.png)

### Columns

| Column | Meaning |
|---|---|
| **Document** | The file. Click it to open the review workspace. |
| **Schema** / **Type** | What the document was classified as. |
| **Classification Confidence** | How sure Bold IDP is about the document type. |
| **Status** | Needs review, in review (and by whom), or completed. |
| **Assigned To** | The reviewer, or **Unassigned**. |
| **Export** | Delivery status after approval. |
| **Updated** | Last change. |

### Filter the queue

Use the tabs above the list:

| Tab | Shows |
|---|---|
| **Needs Review** | Documents waiting for a reviewer. |
| **In Review** | Documents someone has open now. |
| **All** | Every document in the queue. |
| **Assigned to Me** | Documents assigned to you. |

Click **Open Documents** to go to the full Documents list.

### Why a document is in the queue

![A document goes to review when its type is not recognised with enough confidence, a field is below its confidence threshold, or a validation rule fails; otherwise it is auto-approved.](../../../assets/flow-review-why.svg)

- A field's confidence is below its threshold.
- A validation rule failed, such as a required field that is empty.
- The document type could not be recognised with enough confidence.

## Review workspace

Check and correct extracted data side by side with the original document.

### Open a document for review

1. In the **Review queue**, click the document.
2. If it is free, Bold IDP asks whether to start. Click **Yes, Start Reviewing**. The document is now locked to you.

![The review workspace: the document on the left, with each extracted value outlined, and the Extraction Fields panel on the right.](../../../assets/screenshots/review-workspace.png)

### Correct the data

- The page is on one side and the fields are on the other. Fields that need attention are highlighted.
- Click a field to see where its value was found. Type the correct value.
- For tables, edit cells, add rows or delete rows.
- Click **Save Draft** to keep your edits without finishing the review.

### The review lock

Only one person can edit a document at a time. The banner shows **Locked by You**.

- If you are inactive, Bold IDP warns **Are you still reviewing?** before it releases the lock. Click **Continue Reviewing** to keep it, or **Extend Lock** in the banner.
- Click **Release Review Lock** when you stop without finishing, so a colleague can take over.
- If someone else has the document, you can view it but not edit it. When they leave, Bold IDP offers to let you take over.

**Important:** If you lose the lock, your edits stay on screen but cannot be saved until you get a new lock. Click **Re-open** to try again.

### Assign a review

Processing Supervisors and Tenant Administrators can click **Assign** to give the document to a specific **Reviewer**. Only active users with a review role are listed, with the number of reviews each holds. Optionally add **Comments for the Reviewer**; they are shown when the reviewer opens the document.

## Approve or reject

Finish a review by approving the data or rejecting the document.

![Documents that pass every check are auto-approved; others are reviewed, then approved and exported, or rejected with a reason.](../../../assets/flow-approval.svg)

### Approve

1. Fill in every required field and fix any wrong value. The progress bar shows how many fields still need review. **Approve** stays off until none are left.
2. Click **Approve**. There is no confirmation step: the document is approved at once and the **Review queue** opens again.

Warnings do not block approval. In this release the web app has no **Approval Comments** or **Override Reason** box. If an error-level validation rule fails but the document is correct, an override can only be sent through the API (`overrideReason`). See [Review documents through the API](../api/review-api).

After approval, the data is sent to the destinations. See [Export after approval](#export-after-approval).

### Reject

1. Click **Reject**.
2. Choose a **Reason**. It is required.
3. Click **Reject**.

| Reasons |
|---|
| Validation Failure |
| Incorrect Extraction |
| Incorrect Classification |
| Low Confidence Extraction |
| Poor Document Quality |
| Missing Information |
| Duplicate Document |
| Other |

**Important:** Rejecting does not save your edits. Click **Save Draft** first if you want to keep them.

### Automatic approval

When every field meets its confidence threshold and every rule passes, Bold IDP approves the document without a review. It is shown as **Auto-approved**, and its data is exported the same way.

## Export after approval

How approved data reaches your systems, and how to check or retry a delivery.

### How export works

When a document is approved, by a reviewer or automatically, Bold IDP sends its data to every active [destination](./integrations/destinations) set up for its schema. Each attempt is recorded.

### Check the export status

- The **Export** column in the Documents list and the Review queue shows the latest result.
- Click the export status to open **Export details**: the destination, every attempt with its request and response, the payload snapshot and its hash, and the history.

![Export details for a document: destination, mapping, attempts and the failure reason. Here the export failed with DestinationMissing because no destination was set up.](../../../assets/screenshots/export-details.png)

### When an export fails

1. Open the export details and read the **Failure** and the response.
2. Fix the cause, for example a wrong password in the destination or an unreachable server.
3. Click **Retry Export** on the document.

### Download the data yourself

In the [Document viewer](./documents#document-viewer), use the export menu to download **JSON**, **XML**, **CSV** or **Excel**.
