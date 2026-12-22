---
title: "Analytics"
description: "See how well automation is working, and the live health of every document type."
---

## Open Analytics

In the menu, click **Analytics**. Processing Supervisors, Schema Designers and Tenant Administrators can open it.

<!-- Screenshot: Analytics, Insights tab -->

## Tabs

| Tab | What it shows |
|---|---|
| **Insights** | The KPIs, **STP rate over time (%)**, **Documents by source**, and the **Most corrected fields**. |
| **Live health** | For each enabled schema: health, **Queue**, **Throughput** (**Queue / hour**), **STP rate**, **Accuracy** and **Average duration (s)**. |
| **Transactions** | Every document as a transaction. See [Monitor](./monitor). |
| **Errors** | The error and warning log. See [Monitor](./monitor). |

Use the **Range** buttons to choose **Last 7 days** or **Last 30 days**.

## Reading the numbers

- **STP rate** (straight-through processing) is the share of documents approved without a person.
- **Most corrected fields** shows where reviewers change values most. These fields are good candidates for better aliases or rules in the schema.
