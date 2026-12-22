---
title: "Users and invitations"
description: "Invite people, give them roles, and manage their access."
---

## Open user management

In the menu, click **Administration**, then the **Users** tab. Only Tenant Administrators can manage users.

<!-- Screenshot: Administration, Users tab -->

## Invite a user

1. Click **Invite user**.
2. Enter the **Name** and **Email**.
3. Tick one or more **Roles**. See [Roles and permissions](./roles).
4. Save. The user gets an email with a link to set their password. The link is valid for 14 days.

**Tip:** Invitation and password emails need the server's mail settings (`Email:*`). If mail is not set up, use **Copy invite link** and send the link yourself through a secure channel.

## Manage a user

| Action | What it does |
|---|---|
| **Edit** | Change the name and roles. The email can only be changed before the invitation is accepted. |
| **Resend invite** / **Copy invite link** | Send a new invitation, or copy the link to send another way. |
| **Reset password** / **Copy reset link** | Email the user a link to set a new password, or copy it. |
| **Disable** / **Enable** | Block or allow sign-in. A disabled user is signed out within seconds. |
| **Delete** | Remove the user. Their past actions stay in the audit log. |

The list shows each user's **Status**, **Roles** and **Last sign-in**.

## The first administrator

A new installation has no users. Set the `Identity:BootstrapAdmin` settings (name, email and password) for the first start; the server creates that Tenant Administrator. Sign in, invite the real administrators, then remove the bootstrap settings. See [Configuration reference](./configuration).
