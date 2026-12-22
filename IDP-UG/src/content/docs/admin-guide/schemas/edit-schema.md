---
title: "Edit a schema"
description: "Add and arrange the fields, tables and groups that Bold IDP extracts."
---

## Open the editor

In the schema catalog, click **Edit**. The editor shows the package files `schema.json` (fields) and `classifier.json` (classification), in a **Visual** or **JSON** view.

<!-- Screenshot: Schema editor, Fields -->

## Add a field

1. Click **Add Field**.
2. Enter the **Field Name** (for example `invoiceNumber`). The **Display Name** is suggested from it; change it if you like.
3. Choose the **Field Type**. Bold IDP suggests one from the name.
4. Tick **Required** if the document is incomplete without it.
5. Tick **Sensitive** for personal or bank data. It is masked before text is sent to AI when masking is on.
6. Optionally set **Confidence %** (50–100). When empty, the review default threshold is used. Values below the threshold send the document to review.
7. Add **Aliases**: other labels the value appears under, such as *Invoice No.* or *Bill #*.
8. Click **Add**.

## Tables and groups

- A **table** holds repeating rows, such as invoice line items. Add its columns in the same dialog; each column has a name, type and required flag.
- A **group** collects related fields, such as a supplier address. Tables and groups can be added inside a group after it is created.
- Expand or collapse rows in the field list to see what is inside a table or group.

## Save changes

Click **Save**. When a change affects documents already processed, Bold IDP shows **Apply these schema changes?** with the schema changes, business rule changes, the documents affected and any destination mappings that need updating. Click **Save and apply** to continue. Affected documents are reprocessed and show **Reprocessing** until done.

- **Discard changes** drops unsaved edits.
- **Reset to default** returns a built-in schema to its original definition.
