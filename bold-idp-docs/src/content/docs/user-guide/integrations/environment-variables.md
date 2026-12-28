---
title: "Environment variables"
description: "Store passwords, keys and tokens once, encrypted, and use them in sources, destinations and AI settings."
---

Environment variables are secrets that belong to your organisation. Everyone in the organisation who works with integrations uses the same list.

## Why use environment variables

- The secret is typed once and never shown again. Saved values cannot be read back.
- Values are encrypted with AES-256-GCM.
- When a password changes, you update one variable instead of every source or destination.

**Note:** Schema Designers and Tenant Administrators can create, edit and delete variables.

## Create a variable

1. Go to **Integrations › Environment Variables** and click **Create Variable**.
2. Enter a **Name**, for example `SFTP_VENDOR_PASSWORD`. A name starts with an uppercase letter and uses only uppercase letters, numbers and underscores, up to 100 characters. Names must be unique.
3. Enter the **Value (Secret)** and an optional **Description**.
4. Click **Save**.

![The Create Variable dialog. Numbers match the steps: 2, Name; 3, Value (Secret); 4, Save.](../../../../assets/screenshots/create-environment-variable.png)

The list shows each variable's **Name**, **Type** (always *secret*), a hidden **Value** and the **Description**.

## Use a variable

Refer to a variable as `env:NAME`, for example `env:SFTP_VENDOR_PASSWORD`. The dialog shows this text under the name.

| Where | How |
|---|---|
| Sources and destinations | Choose **Saved Secret** and pick the variable, or type `env:NAME` in fields that accept text. |
| AI settings | In **Administration › AI**, enter `env:NAME` as the API key. |

## Edit a variable

1. Click **Edit** next to the variable.
2. Type a new **Value (Secret)**, or leave it blank to keep the current value.
3. Change the **Description** if needed, and click **Save**.

The name cannot be changed. To rename a variable, create a new one and update the places that use it.

## Delete a variable

1. Click **Delete** next to the variable, then **Delete** again to confirm.
2. If a destination still uses the variable, Bold IDP refuses to delete it and lists those destinations. Change them to use another secret first, then delete the variable.

**Caution:** Sources and AI settings that use a deleted variable stop working until you choose another secret.
