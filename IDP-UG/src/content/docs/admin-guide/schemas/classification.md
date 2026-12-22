---
title: "Classification settings"
description: "Tell Bold IDP how to recognise documents of this type."
---

## Open the classifier

In the schema editor, open `classifier.json`.

<!-- Screenshot: Classification settings -->

## Settings

| Setting | Meaning |
|---|---|
| **Classification Fields** | The schema fields used to recognise the type. By default the required fields. Tick or untick **Use … for classification** per field. |
| **Minimum Match Score** | 50–100%, default 70%. A document must reach this score before this schema can be chosen automatically. |
| **Keywords** (Advanced Rules) | Words that help recognise this type, such as *Invoice* or *Tax invoice*. |
| **Never send documents of this type to AI** | Off by default. When on, AI is not used to extract fields of this type, and this type is left out of AI classification. |

Click **Save**. If you leave with unsaved changes, Bold IDP asks before discarding them.
