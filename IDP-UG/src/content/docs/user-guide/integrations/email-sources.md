---
title: "Email sources"
description: "Import PDF, JPG and PNG attachments from a mailbox on a schedule."
---

## Before you start

An administrator must connect the mail provider to the Bold IDP server once. See [Microsoft 365](../../admin-guide/email/microsoft-365), [Gmail and Google Workspace](../../admin-guide/email/gmail) or [IMAP mailboxes](../../admin-guide/email/imap). After that, you add mailboxes here without any server change.

## Add an email source

1. Go to **Integrations › Email** and click **Add email source**.
2. **Connect**: choose the **Source type** and enter a **Name**, such as *Accounts Payable Mailbox*.

   - **Microsoft 365 (Outlook)** or **Gmail**: click the sign-in button, choose the account and accept. Allow pop-ups if the browser blocks the window. The dialog shows **Connected**. For Microsoft 365, enter the **Mailbox address**: your own or a shared mailbox you have Full Access to.
   - **IMAP**: enter the **Server**, **Port**, **Username** and **Password**. Choose **Type or paste password**, or **Saved secret** to use an [environment variable](./environment-variables).
3. **What to import**: choose the folder or label to watch, and optional filters.
4. **After import**: choose what happens to each email and how often to check.
5. **Review**: check the summary. Click **Test connection**; every check must pass. Then click **Save and start**.

<!-- Screenshot: Add email source dialog, Connect step -->

## Settings

| Setting | Default | Notes |
|---|---|---|
| **Only accept mail from** | Empty (everyone) | Sender addresses or domains, separated by commas. Not case-sensitive. |
| **Subject contains** | Empty | Only emails whose subject contains this text. |
| **Only unread messages** | On | Needed for the "mark as read" actions. |
| **Ignore signature logos and inline images** | On | Skips small images embedded in the email body. |
| **Then** (after import) | Mark as read and move to a folder | Also: mark as read, move to a folder, move to Deleted Items. In read-only mode: leave in mailbox. |
| **Folder for imported emails** | Processed | Created if missing. |
| Folder for emails that fail | Failed | Always required, so failed emails are not retried forever. |
| **Retry a failed email** | 3 times | 1, 3 or 5. |
| **Check for new items every** | 5 minutes | 5, 15 or 60 minutes. |
| **Start importing after saving** | On | Untick to save the source paused. |

Only **PDF, JPG and PNG** attachments are imported. Other files, and mail that does not match the filters, are shown as **Skipped** under **Email activity**.

## Check that it works

Send the mailbox an email with a PDF attachment. Within the check interval, it appears under **Email activity** as **Imported**, and the document appears in **Documents** with source **Email**.

## Statuses

| Status | Meaning | What to do |
|---|---|---|
| **Active** | Checked on schedule. | Nothing. |
| **Paused** | Not checked. Mail stays in the mailbox. | Resume when ready. |
| **Needs attention** | The provider refused the saved sign-in: the password changed, access was removed, or the app's secret expired. | Edit the source and sign in again. Mail stays in the mailbox until then. |

**Note:** Email activity is kept for the current server session and clears when the server restarts.
