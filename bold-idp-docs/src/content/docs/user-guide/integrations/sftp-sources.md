---
title: "SFTP sources"
description: "Import files from a folder on an SFTP server on a schedule."
---

## Before you start

- SFTP sources must be turned on for the server (they are by default). If the page says they are turned off, ask your administrator.
- Have the host name, port, user name, and a password or private key. Store the password or key as an [environment variable](./environment-variables) first if you prefer.
- For a test server, see [Windows OpenSSH test server](../../admin-guide/sources/openssh-test-server). For Azure, see [Azure Blob Storage over SFTP](../../admin-guide/sources/azure-blob-sftp).

**Important:** Bold IDP refuses local and link-local addresses such as `localhost`, `127.0.0.1` and `169.254.169.254`. Use the server's reachable host name or network address, and make sure outbound TCP port 22 is open.

**Note:** A server on your private network (for example an address starting 10. or 192.168.) is refused with *This server is on a private network* until an administrator allows it in `Sftp:AllowedPrivateServers`. See [Servers on a private network](../../admin-guide/configuration#servers-on-a-private-network).

## Add an SFTP source

1. Go to **Integrations › SFTP** and click **Add SFTP Source**.
2. **Connect**: enter the **Connection name**, **Host**, **Port** (22) and **Username**. Choose the **Authentication Method**: a password, or a **Private key file** with an optional **Key Passphrase**. For each secret, choose **Type or Paste Password** or **Saved Secret**.
3. **What to Import**: enter the **Source folder** (for example `/outbound/invoices`) and whether to **Include subfolders**.
4. **After Import**: choose the **Action**: move the file to the **Processed folder**, delete it, or leave it. Set the **Failed Folder** (leave empty to keep failed files in place). The polling interval is on the **What to Import** step (default 5 minutes).
5. **Review**: test the connection, then click **Save and Start**. **Save and Start** needs a passing test. **Save** keeps the source as a draft.

![The Add SFTP Source dialog. Numbers match the steps: 2, Connection Name and connection details; 5, Save and Start.](../../../../assets/screenshots/add-sftp-source.png)

**Caution:** With the delete action, the file is deleted from the SFTP server once Bold IDP accepts it.

## How files are handled

- Only PDF, JPG and PNG files are imported.
- A file must stay unchanged for 30 seconds before it is taken, so partly uploaded files are skipped.
- Up to 500 files are taken per check; the rest wait for the next one.
- Every file appears under **SFTP Activity** with its result.
