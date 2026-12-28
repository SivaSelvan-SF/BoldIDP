---
title: "Email sources"
description: "Import PDF, JPG and PNG attachments from a mailbox on a schedule."
---

## Before you start

An administrator must connect the mail provider to the Bold IDP server once. See [Microsoft 365](../../admin-guide/email/microsoft-365), [Gmail and Google Workspace](../../admin-guide/email/gmail) or [IMAP mailboxes](../../admin-guide/email/imap). After that, you add mailboxes here without any server change.

![Microsoft 365 and Gmail need one-time server setup by an administrator; IMAP does not. Then add the source in four steps, test, save and start, and send a test email.](../../../../assets/flow-email-setup.svg)

## Add an email source

1. Go to **Integrations › Email** and click **Add Email Source**.
2. **Connect**: choose the **Source type** and enter a **Name**, such as *Accounts Payable Mailbox*.

   - **Microsoft 365 (Outlook)** or **Gmail**: click the sign-in button, choose the account and accept. Allow pop-ups if the browser blocks the window. The dialog shows **Connected**. For Microsoft 365, enter the **Mailbox Address**: your own or a shared mailbox you have Full Access to.
   - **IMAP**: enter the **Server**, **Port** (993 by default), **Username** and **Password**. Choose **Type or Paste Password**, or **Saved Secret** to use an [environment variable](./environment-variables). The **Folder to Watch** (default INBOX) is also on this step.
3. **What to Import**: set the optional filters, **Check for New Items Every** and **Start Importing After Saving**.
4. **After Import**: choose what happens to each email (**Then**), the folders for imported and failed emails, and **Retry a Failed Email**.
5. **Review**: check the summary. Click **Test Connection**; every check must pass. Then click **Save and Start**. (**Test Connection** and **Save and Start** are available on every step.)

If the test fails, the dialog says why, for example *could not be found. Check the server name.*

![The Add Email Source dialog. Numbers match the steps: 2, Source Type and Name on the Connect step; 5, Save and Start.](../../../../assets/screenshots/add-email-source.png)

## Settings

| Setting | Default | Notes |
|---|---|---|
| **Only Accept Mail From** | Empty (everyone) | Sender addresses or domains, separated by commas. Not case-sensitive. |
| **Subject Contains** | Empty | Only emails whose subject contains this text. |
| **Only Unread Messages** | On | Needed for the "mark as read" actions. |
| **Ignore Signature Logos and Inline Images** | On | Skips small images embedded in the email body. |
| **Then** (after import) | Mark as read and move to a folder | Also: mark as read, move to a folder, move to Deleted Items. In read-only mode: leave in mailbox. |
| **Folder for imported emails** | Processed | Created if missing. |
| Folder for emails that fail | Failed | Always required, so failed emails are not retried forever. |
| **Retry a Failed Email** | 3 times | 1, 3 or 5. |
| **Check for New Items Every** | 5 minutes | 5, 15 or 60 minutes. |
| **Start importing after saving** | On | Untick to save the source paused. |

Only **PDF, JPG and PNG** attachments are imported. Other files, and mail that does not match the filters, are shown as **Skipped** under **Email activity**.

## Check that it works

Send the mailbox an email with a PDF attachment. Within the check interval, it appears under **Email activity** as **Imported**, and the document appears in **Documents** with source **Email**.

## Statuses

| Status | Meaning | What to do |
|---|---|---|
| **Active** | Checked on schedule. | Nothing. |
| **Paused** | Not checked. Mail stays in the mailbox. | Resume when ready. |
| **Needs Attention** | The provider refused the saved sign-in: the password changed, access was removed, or the app's secret expired. | Edit the source and sign in again. Mail stays in the mailbox until then. |

