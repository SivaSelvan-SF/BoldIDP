---
title: "SFTP sources"
description: "Import files from a folder on an SFTP server on a schedule."
---

## Before you start

- SFTP sources must be turned on for the server (they are by default). If the page says they are turned off, ask your administrator.
- Have the host name, port, user name, and a password or private key. Store the password or key as an [environment variable](./environment-variables) first if you prefer.
- For a test server, see [Windows OpenSSH test server](../../admin-guide/sources/openssh-test-server). For Azure, see [Azure Blob Storage over SFTP](../../admin-guide/sources/azure-blob-sftp).

**Important:** Bold IDP refuses local and link-local addresses such as `localhost`, `127.0.0.1` and `169.254.169.254`. Use the server's reachable host name or network address, and make sure outbound TCP port 22 is open.

## Add an SFTP source

1. Go to **Integrations › SFTP** and click **Add SFTP source**.
2. **Connect**: enter the **Connection name**, **Host**, **Port** (22) and **Username**. Choose the **Authentication method**: a password, or a **Private key file** with an optional **Key passphrase**. For each secret, choose **Type or paste password** or **Saved secret**.
3. **What to import**: enter the **Source folder** (for example `/outbound/invoices`) and whether to **Include subfolders**.
4. **After import**: choose the **Action**: move the file to the **Processed folder**, delete it, or leave it. Set the **Failed folder** (leave empty to keep failed files in place) and the polling interval.
5. **Review**: test the connection, then click **Save & start**.

<!-- Screenshot: Add SFTP source dialog -->

**Caution:** With the delete action, the file is deleted from the SFTP server once Bold IDP accepts it.

## How files are handled

- Only PDF, JPG and PNG files up to 50 MB are imported.
- A file must stay unchanged for 30 seconds before it is taken, so partly uploaded files are skipped.
- Up to 500 files are taken per check; the rest wait for the next one.
- Every file appears under **SFTP activity** with its result.
