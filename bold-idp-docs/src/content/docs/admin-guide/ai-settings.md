---
title: "AI settings"
description: "Choose whether and how Bold IDP uses an AI model when its rules are unsure."
---

## How Bold IDP uses AI

Bold IDP classifies and extracts documents with its own rules first. When **Use AI when the rules are unsure** is on, it asks the configured AI model for help on documents and fields the rules cannot settle. When it is off, no document is sent to AI.

## Configure AI

1. Go to **Administration › AI**.
2. Turn on **Use AI when the rules are unsure**.
3. Choose the **Provider**. Providers marked "coming later" cannot be chosen yet.
4. Enter the **Server URL** and **Deployment name** of your model deployment.
5. Enter the API key, or `env:NAME` to read it from a server environment variable. A saved key is never shown; type a new one to replace it, or click **Remove saved key**.
6. Optionally click **Load models** and choose a **Model**. If empty, the deployment name is shown in usage.
7. Set **Masking** (see below).
8. Click **Test connection**. Saving is possible only after the test passes. Then click **Save**.

<!-- Screenshot: AI settings -->

## Masking

With **Masking** on, values of fields marked **Sensitive** in a schema (for example personal or bank data) are masked before any text is sent to AI.

A schema can also exclude its documents from AI completely with **Never send documents of this type to AI**. See [Classification settings](./schemas/classification).

## Usage

The **Usage** table lists, per day (UTC) and provider, the number of **Calls**, **Input tokens**, **Output tokens** and **Failed** calls.
