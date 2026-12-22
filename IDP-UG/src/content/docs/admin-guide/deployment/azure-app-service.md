---
title: "Deploy on Azure App Service"
description: "Host the Bold IDP API on Azure App Service."
---

## Step 1: Create the App Service

Create a Web App with the .NET 10 runtime (Windows or Linux) and deploy the published API to it. Use a custom domain with HTTPS, for example `https://idp-api.example.com`.

## Step 2: Application settings

Go to **App Service › Settings › Environment variables** and add the settings from the [Configuration reference](../configuration), using `__` for each level, for example:

```
ASPNETCORE_ENVIRONMENT = Production
Database__Provider = SqlServer
Database__ConnectionString = <connection string>
Integrations__SecretEncryptionKey = <base64 key>
Cors__AllowedOrigins__0 = https://idp.example.com
EmailIntake__ConnectorMode = Live
EmailIntake__OAuth__RedirectBaseUrl = https://idp-api.example.com
EmailIntake__OAuth__Google__ClientId = <client id>
EmailIntake__OAuth__Google__ClientSecret = <client secret>
```

Click **Save**, then restart the App Service. Keep secrets in Azure Key Vault references where possible.

## Step 3: Keep it running

- Turn on **Always On**, so background checks continue.
- Scale to **one instance**. Two instances would import the same email or file twice.
- Store documents in Azure Blob Storage (`Storage__Provider`), and the integration state on persistent storage.

**Note:** If users see a different Google or Microsoft client than expected, check for an older deployment slot, a Key Vault value, or settings defined in another place. See [Check which Google client is in use](../email/gmail-production#check-which-google-client-is-in-use).

## Step 4: Web client

Host the built web client on Azure Static Web Apps, a Storage static website, or a second App Service. Build it with `VITE_BOLD_IDP_API_BASE_URL` set to the API address.
