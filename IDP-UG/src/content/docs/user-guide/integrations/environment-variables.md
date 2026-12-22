---
title: "Environment variables"
description: "Store passwords, keys and tokens once, encrypted, and use them in sources and destinations."
---

## Why use environment variables

- The secret is typed once and never shown again. Saved values cannot be read back.
- Values are encrypted with AES-256-GCM.
- When a password changes, you update one variable instead of every source or destination.

## Create a variable

1. Go to **Integrations › Environment variables** and click **Create variable**.
2. Enter a **Name**, for example `SFTP_VENDOR_PASSWORD`, and an optional **Description**.
3. Choose the **Type**, for example a password or a private key, and enter the **Value (secret)**.
4. Click **Save**.

<!-- Screenshot: Create environment variable dialog -->

## Use a variable

In a source or destination, choose **Saved secret** and pick the variable from **Select an environment variable…**. In fields that accept text, you can also write `env:VAR_NAME`.

## Edit or delete

Click **Edit** to replace the value or change the description. Click **Delete** to remove it. Sources and destinations that use a deleted variable stop working until you choose another.
