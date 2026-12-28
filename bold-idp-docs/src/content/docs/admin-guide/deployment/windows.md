---
title: "Deploy on Windows (without Docker)"
description: "Run PostgreSQL, the Bold IDP server and nginx on one Windows computer."
---

One Windows computer runs three programs: PostgreSQL, the Bold IDP server (port 8080, reachable only from this computer) and nginx (port 443), which serves the web app and forwards `/api` to the server. Windows Task Scheduler starts the server and nginx. IIS is not used.

Everything is in `C:\BoldIDP`:

| Folder | Content | Replaced by an update? |
|---|---|---|
| `server` | The server | Yes, except `appsettings.Production.json` |
| `web` | The web app | Yes |
| `nginx` | nginx | No |
| `config` | Start script, certificate and web app settings (`config.js`) | No |
| `data` | Documents and keys | **Never. Back it up.** |
| `logs` | Server log | No |

## Step 1: Build the packages

On a build computer with the .NET 10 SDK and Node.js 22, once per version:

```powershell
$out = 'C:\BoldIDP-package'
cd <bold-idp-server>
dotnet publish src\BoldIdp.Api -c Release -r win-x64 --self-contained -o $out\server
Remove-Item $out\server\appsettings.Development.json
Copy-Item deploy\windows $out\config -Recurse
Copy-Item deploy\Set-ManualReview.ps1 $out\config

cd <bold-idp>
npm ci
npx vite build --outDir $out\web --emptyOutDir
```

The server package contains .NET, so the target computer does not need it.

## Step 2: Prepare the computer

1. Install PostgreSQL and the Microsoft Visual C++ Redistributable (x64).
2. Create the database. In `psql` as `postgres`:
   ```sql
   CREATE ROLE boldidp LOGIN PASSWORD '<database password>';
   CREATE DATABASE boldidp OWNER boldidp;
   ```
3. Copy the package folder's content to `C:\BoldIDP`.
4. Download the stable "nginx/Windows" zip from nginx.org and unpack it as `C:\BoldIDP\nginx`. Copy `config\nginx.conf` over `nginx\conf\nginx.conf`.
5. Create the folders: `mkdir C:\BoldIDP\data\files, C:\BoldIDP\data\keys, C:\BoldIDP\logs`
6. Put the certificate for the server name in `config\server.crt` and its private key in `config\server.key` (PEM format).
7. Ports 443 and 8080 must be free. If 8080 is used, choose another port in `appsettings.Production.json` (`Urls`) and in both `proxy_pass` lines of `nginx.conf`.

## Step 3: Settings

Copy `config\appsettings.Production.template.json` to `server\appsettings.Production.json` and replace every `<...>`:

```json
{
  "Urls": "http://127.0.0.1:8080",
  "App": { "PublicUrl": "https://<server name>" },
  "Database": {
    "Provider": "PostgreSql",
    "ConnectionString": "Host=127.0.0.1;Port=5432;Database=boldidp;Username=boldidp;Password=<database password>"
  },
  "Storage": { "Provider": "Local", "RootPath": "C:\\BoldIDP\\data\\files" },
  "Integrations": { "SecretEncryptionKey": "<key>" },
  "ApiIntake": { "DataProtectionKeysPath": "C:\\BoldIDP\\data\\keys" },
  "Identity": {
    "BootstrapAdmin": { "Name": "Administrator", "Email": "<your email>", "Password": "<first password>" }
  },
  "Syncfusion": { "LicenseKey": "<Syncfusion licence key>" }
}
```

Create the key once:

```powershell
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
```

Keep a copy of the key in a safe place, apart from the backups. An existing `appsettings.Production.json` that already has an `Audit` section must keep it.

**Important:** The Syncfusion licence key is needed in two places: `Syncfusion.LicenseKey` in `appsettings.Production.json`, and `config\config.js` for the web app. Browsers can read `config.js`, so put nothing else in it.

## Step 4: Start

In PowerShell as administrator. The programs run as "Local Service", an account with few rights:

```powershell
$r = 'C:\BoldIDP'
icacls $r /inheritance:r /grant 'Administrators:(OI)(CI)F' 'SYSTEM:(OI)(CI)F' 'LOCAL SERVICE:(OI)(CI)RX'
icacls $r\data /grant 'LOCAL SERVICE:(OI)(CI)M'; icacls $r\logs /grant 'LOCAL SERVICE:(OI)(CI)M'; icacls $r\nginx /grant 'LOCAL SERVICE:(OI)(CI)M'

$who  = New-ScheduledTaskPrincipal -UserId 'NT AUTHORITY\LOCAL SERVICE' -LogonType ServiceAccount
$when = New-ScheduledTaskTrigger -AtStartup
$how  = New-ScheduledTaskSettingsSet -ExecutionTimeLimit 0 -RestartCount 10 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask 'BoldIDP Server' -Principal $who -Trigger $when -Settings $how -Action (New-ScheduledTaskAction -Execute "$r\config\start-server.cmd")
Register-ScheduledTask 'BoldIDP Web' -Principal $who -Trigger $when -Settings $how -Action (New-ScheduledTaskAction -Execute "$r\nginx\nginx.exe" -WorkingDirectory "$r\nginx")
Start-ScheduledTask 'BoldIDP Server'; Start-ScheduledTask 'BoldIDP Web'

New-NetFirewallRule -DisplayName 'Bold IDP' -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow
```

The first start creates the database tables.

## Step 5: Check

1. `https://<server name>/health/ready` answers `Healthy` or `Degraded`. `Degraded` is normal when the built-in review thresholds are used. `/health/details` must not name the licence, the database or the storage as a problem.
2. Sign in at `https://<server name>` with the first administrator. Change the password, then delete `BootstrapAdmin` from `appsettings.Production.json`.
3. Upload a document. It must end in **Review Required**.
4. Restart the computer and repeat step 1.

If something fails, read `logs\server.log` and `nginx\logs\error.log`.

## Stop, start and update

- **Stop:**
  ```powershell
  Stop-ScheduledTask 'BoldIDP Server'; Stop-ScheduledTask 'BoldIDP Web'
  Get-Process | Where-Object Path -like 'C:\BoldIDP\*' | Stop-Process -Force
  ```
- **Start:** `Start-ScheduledTask 'BoldIDP Server'; Start-ScheduledTask 'BoldIDP Web'`
- **Update:** stop, make a [backup](./backup), replace `server` (keep `appsettings.Production.json`) and `web`, then start.
