---
title: "Audit log"
description: "See who changed what in administration, integrations and settings."
---

## Open the audit log

Go to **Administration › Audit**. Only Tenant Administrators can read it.

<!-- Screenshot: Audit log -->

| Column | Meaning |
|---|---|
| **When** | Date and time of the event. |
| **Category** | The area, for example users, API sources or AI settings. |
| **Action** | What happened, for example *API Key Regenerated* or *API Request Rejected*. |
| **Target** | The user, source or item affected. |
| **Details** | More information about the event. |

Filter by category, use **Next** and **Previous** to page, and click **Refresh** for new events.

Audit records are kept for 7 years by default (`Audit:Retention:RetentionYears`) and are protected against tampering. Deleting a document keeps its audit trail.

Review actions on documents have their own trail, readable by Processing Supervisors, from **View Review Record** on a document.
