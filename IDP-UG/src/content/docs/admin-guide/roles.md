---
title: "Roles and permissions"
description: "Bold IDP has five fixed roles. A user's access is the sum of all their roles."
---

## The roles

| Role | Intended for |
|---|---|
| **Tenant Administrator** | IT or system owners. Everything, including users, AI settings and review overrides. |
| **Schema Designer** | People who define document types, integrations and destinations. |
| **Document Processor** | People who upload documents and follow them. |
| **Manual Review Operator** | Reviewers who correct and approve documents. |
| **Processing Supervisor** | Team leads who oversee review work and monitoring. |

## What each role can do

| Permission | Tenant Administrator | Schema Designer | Document Processor | Manual Review Operator | Processing Supervisor |
|---|---|---|---|---|---|
| Manage users and roles | Yes | — | — | — | — |
| View the admin audit log | Yes | — | — | — | — |
| Create, edit and publish schemas | Yes | Yes | — | — | — |
| View schemas | Yes | Yes | — | — | — |
| Integrations | Yes | Yes | — | — | — |
| Upload and view documents | Yes | Yes | Yes | Yes | Yes |
| Open the review queue and work reviews | Yes | — | — | Yes | Yes |
| Assign reviews to others | Yes | — | — | — | Yes |
| Read the review audit trail | Yes | — | — | — | Yes |
| Override and force-unlock reviews | Yes | — | — | — | — |

The same table is shown read-only under **Administration › Roles**.

## Menu sections by role

| Menu section | Shown to |
|---|---|
| Home, Documents | Every role |
| Review | Manual Review Operator, Processing Supervisor, Tenant Administrator |
| Integrations | Schema Designer, Tenant Administrator |
| Analytics | Schema Designer, Processing Supervisor, Tenant Administrator |
| Administration | Schema Designer (Schemas only), Tenant Administrator |

**Note:** Role names on their own grant nothing; the server checks each permission on every request. Sections a user cannot use are removed from their menu.
