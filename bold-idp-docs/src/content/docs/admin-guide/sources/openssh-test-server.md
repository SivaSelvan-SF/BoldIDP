---
title: "Windows OpenSSH test server"
description: "Set up an SFTP server on Windows to try SFTP sources before connecting a partner's server."
---

**Note:** This is for testing. In production, use your organization's managed SFTP service.

## Step 1: Install OpenSSH Server

In PowerShell as Administrator:

```powershell
Get-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
# If State is NotPresent:
DISM.exe /Online /Add-Capability /CapabilityName:OpenSSH.Server~~~~0.0.1.0

Start-Service sshd
Set-Service -Name sshd -StartupType Automatic
Get-Service sshd
```

If installation fails on a managed PC, Windows Update may be redirected to a WSUS server by policy; ask IT.

## Step 2: Create a test user

```powershell
$Password = Read-Host "Password for the SFTP test account" -AsSecureString
New-LocalUser -Name "sftptest" -Password $Password -Description "Local SFTP testing account"
Get-LocalUser -Name "sftptest"
```

## Step 3: Get the host key fingerprint

Bold IDP verifies the server's host key. Get its SHA256 fingerprint:

```powershell
ssh-keyscan -p 22 localhost | ssh-keygen -lf -
```

Copy the `SHA256:…` value.

## Step 4: Check with an SFTP client

1. In an SFTP client such as WinSCP, create a session: protocol **SFTP**, the computer's host name or network address, port **22**, user `sftptest`.
2. Connect, confirm the fingerprint matches Step 3, and upload a sample PDF to the folder Bold IDP will read.

## Step 5: Add the source in Bold IDP

1. Store the password under [Environment variables](../../user-guide/integrations/environment-variables), for example `SFTP_TEST_PASSWORD`.
2. Your test computer is on a private network, so allow it first: add its host name and port to `Sftp:AllowedPrivateServers` (for example `mypc.corp.local:22`) and restart the server. See [Servers on a private network](../configuration#servers-on-a-private-network).
3. Add the source in [SFTP sources](../../user-guide/integrations/sftp-sources) with exactly the same host name (not `localhost`, which Bold IDP always refuses), port 22, user `sftptest` and the saved secret.
4. Test, then save and start.
