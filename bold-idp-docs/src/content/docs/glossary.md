---
title: "Glossary"
description: "Words used in Bold IDP and in this guide."
---

| Term | Meaning |
|---|---|
| **Approve** | Confirm a reviewed document. Its data is then sent to the destinations. |
| **Auto-approved** | Approved without a person, because every field met its confidence threshold and every rule passed. |
| **Classification** | Deciding which document type (schema) a file is, for example an invoice. |
| **Classification confidence** | How sure Bold IDP is about the document type, from 0 to 100%. A low value sends the document to review. |
| **Delivery** | One sending of a document's data to a destination, with its result. See [Deliveries](./user-guide/integrations/deliveries). |
| **Destination** | Where approved data is sent: a REST API, a database or an SFTP server. See [Destinations](./user-guide/integrations/destinations). |
| **Environment variable** | A password, key or token saved once, encrypted, and used as `env:NAME` in sources, destinations and AI settings. See [Environment variables](./user-guide/integrations/environment-variables). |
| **Extraction** | Reading field values, such as an invoice number, from a document. |
| **Field confidence** | How sure Bold IDP is about one extracted value. Below the field's threshold, the document goes to review. |
| **Masking** | Replacing personal data with placeholders before text is sent to AI. See [AI settings](./admin-guide/administration#ai-settings). |
| **Review lock** | While you have a document open in review, others cannot edit it. |
| **Review queue** | Documents waiting for a person to check them. See [Review and approval](./user-guide/review-and-approval). |
| **Schema** | The definition of a document type: its fields, rules and how it is recognised. See [Schemas](./admin-guide/schemas). |
| **Source** | Where documents come from automatically: a mailbox, an SFTP server or the REST API. See [Integrations overview](./user-guide/integrations/overview). |
| **STP rate** | Straight-through processing rate: the share of documents approved without a person. |
