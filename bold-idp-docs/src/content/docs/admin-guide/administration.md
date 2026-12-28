---
title: "Administration"
description: "Manage users and invitations, roles and permissions, organizations, AI settings, and the audit log."
---

## Users and invitations

Invite people, give them roles, and manage their access.

### Open user management

In the menu, click **Administration**, then the **Users** tab. Only Tenant Administrators can manage users.

![Admin, Users tab: the user list with Edit, Reset Password and Copy Reset Link, and the Invite User button.](../../../assets/screenshots/admin-users.png)

### Invite a user

1. Click **Invite User**.
2. Enter the **Name** and **Email**.
3. Tick one or more **Roles**. See [Roles and permissions](#roles-and-permissions).
4. Click **Invite**. The user gets an email with a link to set their password. The link is valid for 14 days.

**Tip:** Invitation and password emails need the server's mail settings (`Email:*`). If mail is not set up, use **Copy Invite Link** and send the link yourself through a secure channel.

### Manage a user

| Action | What it does |
|---|---|
| **Edit** | Change the name and roles. The email can only be changed before the invitation is accepted. |
| **Resend Invite** / **Copy Invite Link** | Send a new invitation, or copy the link to send another way. |
| **Reset Password** / **Copy Reset Link** | Email the user a link to set a new password, or copy it. |
| **Disable** / **Enable** | Block or allow sign-in. A disabled user is signed out within seconds. |
| **Delete** | Remove the user. Their past actions stay in the audit log. |

The list shows each user's **Status**, **Roles** and **Last Sign-in**.

### The first administrator

A new installation has no users. Set the `Identity:BootstrapAdmin` settings (name, email and password) for the first start; the server creates that Tenant Administrator. Sign in, invite the real administrators, then remove the bootstrap settings. See [Configuration reference](./configuration).

## Roles and permissions

Bold IDP has five fixed roles. A user's access is the sum of all their roles.

### The roles

| Role | Intended for |
|---|---|
| **Tenant Administrator** | IT or system owners. Everything, including users, AI settings and review overrides. |
| **Schema Designer** | People who define document types, integrations and destinations. |
| **Document Processor** | People who upload documents, follow them and correct their document type. |
| **Manual Review Operator** | Reviewers who correct and approve documents. |
| **Processing Supervisor** | Team leads who oversee review work, assign and override reviews, and watch analytics. |

### What each role can do

| Permission | Tenant Administrator | Schema Designer | Document Processor | Manual Review Operator | Processing Supervisor |
|---|---|---|---|---|---|
| Manage users and roles | Yes | — | — | — | — |
| View the admin audit log | Yes | — | — | — | — |
| AI settings | Yes | — | — | — | — |
| Create, edit and publish schemas | Yes | Yes | — | — | — |
| Integrations | Yes | Yes | — | — | — |
| View documents | Yes | Yes | Yes | Yes | Yes |
| Upload documents | Yes | — | Yes | — | — |
| Change a document's type (classification) | Yes | — | Yes | — | Yes |
| Open the review queue and work reviews | Yes | — | — | Yes | Yes |
| Assign reviews to others | Yes | — | — | — | Yes |
| Read the review audit trail | Yes | — | — | — | Yes |
| Override and force-unlock reviews | Yes | — | — | — | Yes |
| Analytics | Yes | Yes | — | — | Yes |

The same table is shown read-only under **Administration › Roles**.

### Menu sections by role

| Menu section | Shown to |
|---|---|
| Home, Documents | Every role |
| Review | Manual Review Operator, Processing Supervisor, Tenant Administrator |
| Integrations | Schema Designer, Tenant Administrator |
| Analytics | Schema Designer, Processing Supervisor, Tenant Administrator |
| Administration | Schema Designer (Schemas only), Tenant Administrator |

**Note:** Role names on their own grant nothing; the server checks each permission on every request. Sections a user cannot use are removed from their menu.

## AI settings

Choose whether and how Bold IDP uses an AI model when its rules are unsure.

### How Bold IDP uses AI

Bold IDP classifies and extracts documents with its own rules first. When **Use AI When the Rules Are Unsure** is on, it asks the configured AI model for help on documents and fields the rules cannot settle. When it is off, no document is sent to AI.

### Configure AI

1. Go to **Administration › AI**.
2. Turn on **Use AI When the Rules Are Unsure**.
3. Choose the **Provider**. Providers marked "coming later" cannot be chosen yet.
4. Enter the **Server URL** and **Deployment Name** of your model deployment.
5. Enter the API key, or `env:NAME` to use a saved [environment variable](../user-guide/integrations/environment-variables) of your organisation. A saved key is never shown; type a new one to replace it, or click **Remove Saved Key**.
6. Optionally type the **Model** name. If empty, the deployment name is shown in usage.
7. Set **Masking** (see below).
8. Click **Test Connection**. Saving is possible only after **Connection test passed.** appears. Then click **Save**.

![Admin, AI tab. Numbers match the steps: 2, the Use AI When the Rules Are Unsure option; 8, Save. The other fields appear after AI is turned on.](../../../assets/screenshots/admin-ai-settings.png)

### Masking

With **Masking** on, Bold IDP finds personal data in the document text, such as email addresses, phone numbers, card numbers and bank account numbers, and replaces each value with a placeholder before the text is sent to AI. The real values never leave the server; they are put back when the answer returns.

**Important:** Masking does **not** hide names, postal addresses or dates of birth. Turn AI on only if these may be sent to your AI provider, or exclude the document type from AI (below).

A schema can also exclude its documents from AI completely with **Never Send Documents of This Type to AI**. See [Classification settings](./schemas#classification-settings).

### Usage

The **Usage** table lists, per day (UTC) and provider, the number of **Calls**, **Input tokens**, **Output tokens** and **Failed** calls.

## Audit log

See who changed what in administration, integrations and settings.

### Open the audit log

Go to **Administration › Audit**. Only Tenant Administrators can read it.

![Admin, Audit tab: events with time, category, action, user and target.](../../../assets/screenshots/admin-audit-log.png)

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
