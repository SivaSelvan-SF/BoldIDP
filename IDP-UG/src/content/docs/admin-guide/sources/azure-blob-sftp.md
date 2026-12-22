---
title: "Azure Blob Storage over SFTP"
description: "Use an Azure storage account's SFTP endpoint as a Bold IDP source or destination."
---

## Prerequisites

- A Standard general-purpose v2 or Premium block blob storage account with **Hierarchical namespace** enabled.
- Outbound TCP port 22 open from the Bold IDP server. If the storage firewall uses **Selected networks**, allow the Bold IDP server's outbound IP addresses.

## Step 1: Enable SFTP

In the Azure portal, open the storage account, select **Settings › SFTP** and click **Enable SFTP**. Or use the Azure CLI:

```bash
az storage account update \
  --resource-group <resource-group> \
  --name <storage-account> \
  --enable-sftp=true
```

## Step 2: Create a local user

1. On the SFTP page, click **Add local user** and enter a user name, for example `boldidp`.
2. Choose **SSH password** (copy the generated password at once; it cannot be shown again) or an **SSH key pair**.
3. Under **Container permissions**, select the container and grant: for a source, **Read** and **List** (plus **Delete** or **Write** if Bold IDP moves or deletes files); for a destination, **Write**, **Create** and **List**.
4. Set the **Home directory** to the container (for example `idp-documents`) or a folder in it (for example `idp-documents/inbox`), and click **Add**.

## Step 3: Connection values for Bold IDP

| Bold IDP field | Format | Example |
|---|---|---|
| Host | `<account>.blob.core.windows.net` | `contosoidp.blob.core.windows.net` |
| Port | 22 | 22 |
| Username (home directory set) | `<account>.<user>` | `contosoidp.boldidp` |
| Username (no home directory) | `<account>.<container>.<user>` | `contosoidp.idp-documents.boldidp` |
| Password or private key | From Step 2, stored as an environment variable | `AZURE_SFTP_PASSWORD` |
| Source folder | `/` when the home directory is set, or a subfolder | `/inbox` |

**Important:** Always use the `.blob.core.windows.net` host. The Data Lake endpoint (`.dfs.core.windows.net`) does not support SFTP.

Then add the source in [SFTP sources](../../user-guide/integrations/sftp-sources), or a destination in [Destinations](../../user-guide/integrations/destinations). Compare the host key fingerprint with Microsoft's published list of SFTP host keys.

**Note:** Azure charges an hourly rate whenever SFTP is enabled on a storage account, even between Bold IDP checks.
