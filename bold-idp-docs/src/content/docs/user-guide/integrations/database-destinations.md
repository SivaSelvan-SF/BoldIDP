---
title: "Database destinations"
description: "Write approved document data straight into SQL Server or PostgreSQL tables."
---

## Connect

1. Go to **Integrations › Destinations** and click **Add Database**.
2. Enter the **Destination Name** and choose the **Database Type**: **SQL Server** or **PostgreSQL**.
3. Enter the server, database and, optionally, the **Database Schema**.
4. For SQL Server, choose **SQL Server Authentication** (user name and password) or **Windows Authentication**. Tick **Trust server certificate** only for servers with a self-signed certificate.
5. Test the connection.

## Map fields to tables

Each document schema has its own table. All schemas use this one connection.

1. Choose a **Document Schema**.
2. Choose a **New table** and enter the **Table Name**, or pick an **Existing table**. Choose **Let Bold IDP manage this table** to have it create and update the columns.
3. Map each **Extracted Field** to a **Column**, or click **Match Columns by Name**. Fields you do not need can be excluded.
4. Under **Tables and Groups**, map each table field of the schema to its own child table. Child rows are linked to the main row by `IdpDocumentId`.
5. Save. Table changes are applied when you save.

![The Field Mapping step of a database destination. Numbers match the steps: 1, Document Schema; 2, Table Name; 3, the column for each field; 4, Tables and Groups.](../../../../assets/screenshots/database-field-mapping.png)

**Note:** If a column does not match its field's type, Bold IDP suggests **Rename the Column (Recommended)** or **Use a New Column** rather than changing your data.
