---
title: "Schema catalog"
description: "Schemas define your document types: how to recognise them and which data to extract."
---

## Open the catalog

Go to **Administration › Schemas**. Schema Designers and Tenant Administrators can open it.

<!-- Screenshot: Schema catalog -->

Each row is a schema package with its **Package Name**, **Source**, **Status**, number of **Fields** and **Rules**, and **Actions**.

## Create a schema

1. Click **New Schema**.
2. Enter a unique **Schema Name** (up to 100 characters).
3. Choose the **Document Category**: the type of document this schema processes.
4. Optionally choose the **Business Area** that owns it, for example *Invoice Processing*.
5. Click **Create Schema**, then add fields. See [Edit a schema](./edit-schema).

## Duplicate a schema

Use an existing schema as a template. Choose the **Source Schema**, enter a unique **New Schema Name** and an optional description, and click **Duplicate**. The copy is created with **Inactive** status.

## Import and export packages

- **Export Package** downloads a schema as a package file to move it to another installation.
- **Import Package** has three steps: **Choose package**, **Validate package** (the server checks it and shows field count, rule count, warnings, errors and name conflicts) and **Create schema**. Then click **Open Schema**.

## Activate, deactivate and delete

- Only active schemas are used to classify new documents.
- **Deactivate** stops a schema from being used for new documents; existing documents are kept.
- **Delete Schema** removes it after confirmation.
