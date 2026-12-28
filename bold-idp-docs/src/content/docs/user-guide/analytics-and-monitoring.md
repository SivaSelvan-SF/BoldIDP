---
title: "Analytics and monitoring"
description: "See how well automation is working, the live health of every document type, and individual transactions and errors."
---

## Analytics

See how well automation is working, and the live health of every document type.

### Open Analytics

In the menu, click **Analytics**. Processing Supervisors, Schema Designers and Tenant Administrators can open it.

![Analytics, Insights tab: STP rate, accuracy figures and charts for the selected range.](../../../assets/screenshots/analytics-insights.png)

### Tabs

| Tab | What it shows |
|---|---|
| **Insights** | The KPIs, **STP Rate Over Time (%)**, **Documents by Source**, and the **Most Corrected Fields**. |
| **Live health** | For each enabled schema: health, **Queue**, **Throughput** (**Queue / Hour**), **STP Rate**, **Accuracy** and **Average Duration (s)**. |
| **Transactions** | Every document as a transaction. See [Monitor](#monitor). |
| **Errors** | The error and warning log. See [Monitor](#monitor). |

Use the **Range** buttons to choose **Last 7 days** or **Last 30 days**.

### Reading the numbers

- **STP Rate** (straight-through processing) is the share of documents approved without a person.
- **Most Corrected Fields** shows where reviewers change values most. These fields are good candidates for better aliases or rules in the schema.

## Monitor

Follow individual transactions and investigate errors.

### Transactions

Open **Analytics › Transactions**. Each row is one document: when it was **Received**, its **Schema**, **Stage** and **Status**.

1. Filter by schema, status and period: **Last hour**, **Last 24 hours**, **Last 7 days** or **Last 30 days**. The filters are kept in the page address, so you can share a filtered view.
2. Click the file name to open its **Event log**: each event with its time and level.
3. For a document in review, click **Open for review**.

![Analytics, Transactions tab. Numbers match the steps: 1, Filters; 2, a file name; 3, Open for Review.](../../../assets/screenshots/analytics-transactions.png)

### Errors

Open **Analytics › Errors**. The error log lists errors and warnings with the date, transaction ID, schema, step and description.

- Search by transaction ID or description.
- Filter by **Event** (all, error or warning), **Schema** and **Period**.
- Click a transaction ID to open its event log.
- Click **Export to CSV** to download the filtered list. If the list is very long, the export says it was shortened.
