---
title: "IMAP mailboxes"
description: "Connect any mailbox that supports IMAP, including Gmail with an app password."
---

## When to use IMAP

Use IMAP for mail servers other than Microsoft 365 and Gmail, or for a Gmail account when the Google app sign-in is not available. The password is stored encrypted and is never shown again. The connection always uses SSL/TLS.

## Connection settings

| Field | Value |
|---|---|
| **Server** | The IMAP host, for example `imap.gmail.com` |
| **Port** | `993` |
| **Username** | Usually the full email address |
| **Password** | The mailbox password or an app password. Type or paste it, or choose a **Saved secret**. |

## Gmail over IMAP

Google does not accept the normal account password from most third-party applications. Use an app password.

### 1. Enable IMAP

1. In Gmail, click **Settings › See all settings**.
2. Open **Forwarding and POP/IMAP**.
3. Under **IMAP access**, select **Enable IMAP** and click **Save Changes**.

### 2. Turn on 2-Step Verification

At `myaccount.google.com/security`, under **How you sign in to Google**, set up **2-Step Verification**.

### 3. Create an app password

1. Open `myaccount.google.com/apppasswords` and sign in.
2. Enter a name, for example *Bold IDP IMAP*, and click **Create**.
3. Copy the 16-character password. Use it in Bold IDP instead of the Gmail password.

**Note:** If the app password option is missing, 2-Step Verification is off, the account uses Advanced Protection, or a Workspace administrator has disabled app passwords.

## Add the source and test

In [Email sources](../../user-guide/integrations/email-sources), choose **IMAP**, enter the settings above, choose the folder to watch, and click **Test connection**. Send a test email with a PDF and check **Email activity**.

## Troubleshooting

| Problem | Check |
|---|---|
| Authentication failed | The app password, that IMAP is enabled, that 2-Step Verification is on, and Google account security alerts. |
| Cannot connect | Server `imap.gmail.com`, port `993`, and that outbound port 993 is open from the Bold IDP server. |
