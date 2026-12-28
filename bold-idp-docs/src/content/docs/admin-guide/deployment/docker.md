---
title: "Deploy with Docker"
description: "Run the Bold IDP server and web app as two containers."
sidebar:
  badge:
    text: "Updated"
    variant: "note"
---

Bold IDP runs as two containers: the **server** (port 8080) and the **web app** (nginx, port 80), which serves the pages and forwards `/api` and `/health` to the server. Put your HTTPS endpoint in front of the web app.

## Step 1: Build the images

```bash
# In the server repository
docker build -t boldidp-api .
# In the client repository
docker build -t boldidp-web .
```

## Step 2: Start the server

All settings come from environment variables. See the [Configuration reference](../configuration) for every setting.

```bash
docker run -d --name api \
  -e Database__Provider=PostgreSql \
  -e "Database__ConnectionString=Host=db;Database=boldidp;Username=<user>;Password=<password>" \
  -e Storage__Provider=Local \
  -e "Integrations__SecretEncryptionKey=<key>" \
  -e ApiIntake__DataProtectionKeysPath=/var/lib/boldidp/keys \
  -e "App__PublicUrl=https://idp.example.com" \
  -e "Identity__BootstrapAdmin__Name=Administrator" \
  -e "Identity__BootstrapAdmin__Email=<your email>" \
  -e "Identity__BootstrapAdmin__Password=<first password>" \
  -e "Syncfusion__LicenseKey=<Syncfusion licence key>" \
  -v boldidp-data:/var/lib/boldidp \
  -v boldidp-files:/var/lib/boldidp/files \
  boldidp-api
```

Create the encryption key once with `openssl rand -base64 32` and keep a copy in a safe place.

## Step 3: Start the web app

```bash
docker run -d --name web -p 80:80 \
  -e BOLDIDP_API_UPSTREAM=http://api:8080 \
  -e "SYNCFUSION_LICENSE_KEY=<Syncfusion licence key>" \
  boldidp-web
```

Both containers must be on the same Docker network. `BOLDIDP_API_UPSTREAM` is the address of the server container (default `http://api:8080`).

## Run only the server image

You can skip Step 3 and use Bold IDP only through its API.

1. Start the server as in Step 2, and publish its port, for example `-p 8080:8080`.
2. Put your HTTPS endpoint in front of port 8080.
3. Sign in with the first administrator through the API. See [Sign in for setup and review](../../api/authentication#sign-in-for-setup-and-review).
4. Invite users and create API sources through the API. See [Users and passwords through the API](../../api/users-and-passwords) and [Set up an API source through the API](../../api/api-source-setup).

**Note:** Invitation and reset emails link to web app pages. Without the web app, take the `token` from the link and use the API.

## Step 4: Check

1. Open `https://idp.example.com/health/ready`. It must answer `Healthy` or `Degraded`. `Degraded` is normal when the built-in review thresholds are used.
2. `/health/details` must not name the licence, the database or the storage as a problem.
3. Sign in with the first administrator and change the password. Then remove the `Identity__BootstrapAdmin__*` variables.

**Note:** A document that was being processed when the server stopped starts again by itself 10 minutes after its last activity. Nothing has to be uploaded again.
