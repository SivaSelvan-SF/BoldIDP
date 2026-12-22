---
title: "Approve, reject or send back"
description: "Finish a review by approving the data or rejecting the document."
---

## Approve

1. When the fields are correct, click **Approve**.
2. If anything blocks approval, the dialog lists what to resolve first.
3. Add optional **Approval comments** and confirm.

When a validation rule still fails but the document is correct, a person with permission to override gives an **Override reason** explaining why.

After approval, the data is sent to the destinations. See [Export after approval](./export).

## Reject

1. Click **Reject**.
2. Choose a **Reason** and write **Comments**. Both are required.
3. Tick **Request re-extraction** to have the document processed again. A new extraction, and later a new review, is created.
4. Confirm.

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

## Automatic approval

When every field meets its confidence threshold and every rule passes, Bold IDP approves the document without a review. It is shown as **Auto-approved**, and its data is exported the same way.
