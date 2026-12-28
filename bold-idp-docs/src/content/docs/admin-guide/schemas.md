---
title: "Schemas"
description: "Find, create, import and manage schemas, edit their fields and tables, and set how documents are classified."
---

## Schema catalog

Schemas define your document types: how to recognise them and which data to extract.

### Open the catalog

Go to **Administration › Schemas**. Schema Designers and Tenant Administrators can open it.

![The Schema Catalog with its prebuilt schema packages, and the New Schema and Import Package buttons.](../../../assets/screenshots/schema-catalog.png)

Each row is a schema package with its **Package Name**, **Source**, **Status**, number of **Fields** and **Rules**, and **Actions**.

### Create a schema

1. Click **New Schema**.
2. Enter a unique **Schema Name** (up to 100 characters).
3. Choose the **Document Category**: the type of document this schema processes.
4. Click **Create Schema**, then add fields. See [Edit a schema](#edit-a-schema).

### Duplicate a schema

Use an existing schema as a template. In the list, open the menu next to **Edit** and click **Duplicate**. Choose the **Source Schema**. The **New Schema Name** is filled in as *name - Copy*; replace it with a unique name. Add an optional description and click **Create Duplicate**. The copy is created **Active** and opens in the editor.

### Import and export packages

- **Export Package** downloads a schema as a package file to move it to another installation.
- **Import Package** has three steps: **Choose package**, **Validate package** (the server checks it and shows field count, rule count, warnings, errors and name conflicts) and **Create schema**. Then click **Open Schema**.

### Activate, deactivate and delete

- Only active schemas are used to classify new documents.
- **Deactivate** stops a schema from being used for new documents; existing documents are kept.
- **Delete Schema** removes it after confirmation.

## Edit a schema

Add and arrange the fields, tables and groups that Bold IDP extracts.

### Open the editor

In the schema catalog, click **Edit**. The editor shows the package files `schema.json` (fields) and `classifier.json` (classification), in a **Visual** or **JSON** view.

![The schema editor, Fields and Rules: each field with its display name, type, required, sensitive, confidence and aliases.](../../../assets/screenshots/schema-editor.png)

### Add a field

1. Click **Add Field**.
2. Enter the **Field Name** (for example `invoiceNumber`). The **Display Name** is suggested from it; change it if you like.
3. Choose the **Field Type**. Bold IDP suggests one from the name.
4. Tick **Required** if the document is incomplete without it.
5. Tick **Sensitive** for personal or bank data.
6. Optionally set **Confidence %** (50–100). When empty, the review default threshold is used. Values below the threshold send the document to review.
7. Add **Aliases**: other labels the value appears under, such as *Invoice No.* or *Bill #*.
8. Click **Add**.

### Tables and groups

- A **table** holds repeating rows, such as invoice line items. Add its columns in the same dialog; each column has a name, type and required flag.
- A **group** collects related fields, such as a supplier address. Tables and groups can be added inside a group after it is created.
- Expand or collapse rows in the field list to see what is inside a table or group.

### Save changes

Click **Save Changes**. When a change affects documents already processed, Bold IDP shows **Apply these schema changes?** with the schema changes, business rule changes, the documents affected and any destination mappings that need updating. Click **Save and apply** to continue. Affected documents are reprocessed and show **Reprocessing** until done.

- **Discard changes** drops unsaved edits.
- **Reset to Default** returns a built-in schema to its original definition.

## Classification settings

Tell Bold IDP how to recognise documents of this type.

### Open the classifier

In the schema editor, open `classifier.json`.

![The schema editor, classifier view: the fields used to recognise documents of this type.](../../../assets/screenshots/classification-settings.png)

### Settings

| Setting | Meaning |
|---|---|
| **Classification Fields** | The schema fields used to recognise the type. By default the required fields. Tick or untick the box next to each field. |
| **Minimum Match Score** | 50–100%, default 70%. A document must reach this score before this schema can be chosen automatically. |
| **Keywords** (Advanced Rules) | Words that help recognise this type, such as *Invoice* or *Tax invoice*. |
| **Never Send Documents of This Type to AI** | Off by default. When on, AI is not used to extract fields of this type, and this type is left out of AI classification. |

Click **Save Changes**. If you leave with unsaved changes, Bold IDP asks before discarding them.
