---
title: "Getting started"
description: "Accept your invitation, sign in, manage your password, and find your way around the Home page."
---

## Accept your invitation

Do this once, the first time you use Bold IDP.

### Before you start

An administrator adds you under **Administration › Users** and chooses your roles. Bold IDP then emails you an invitation link. The link is valid for 14 days.

### Set your password

1. Open the invitation email and click the link. The **Set Your Password** page opens.
2. Enter a **Password** (at least 8 characters, with a letter and a number) and type it again in **Confirm Password**.
3. Click **Set Password**. When **Password Set** appears, click **Go to Sign In**.
4. Sign in with your email and the new password.

<!-- Screenshot: Set your password page -->

### If the invitation link does not work

| What you see | What to do |
|---|---|
| **Invitation Expired** | Ask your administrator to click **Resend Invite** for your account. |
| **Something Went Wrong** | Click **Try Again**. If it keeps failing, ask your administrator for a new link. |
| The email never arrived | Check your spam folder. Your administrator can also copy the link with **Copy Invite Link** and send it to you another way. |

## Sign in

1. Open the Bold IDP address your administrator gave you, for example `https://idp.yourcompany.com`.
2. Enter your **Email** and **Password**, then click **Sign In**.
3. The **Home** page opens. The menu on the left shows only the sections your roles allow.

![The Sign In to Bold IDP page. Number 2 matches the step: enter your email and password, then click Sign In.](../../../assets/screenshots/sign-in.png)

**Note:** New users do not sign up from this page. Open the invitation link your administrator sent you to set your password first. See [Accept your invitation](#accept-your-invitation).

## Reset a forgotten password

1. On the sign-in page, click **Forgot Password?**.
2. Enter the email you sign in with and click **Send Reset Link**.
3. Open the email from Bold IDP and click the link. If no email arrives, check your spam folder.
4. Enter a **New Password** and **Confirm New Password**, then click **Set Password**.
5. When **Password Changed** appears, click **Go to Sign In**.

A password needs at least 8 characters, with a letter and a number.

**Note:** A link you request yourself is valid for 1 hour; a link sent by an administrator is valid for 24 hours. You can request a new link once a minute. If the link has expired, the page says **Reset Link Expired**. Click **Request a New Link** and start again. An administrator can also send you a reset link from **Administration › Users**.

**Tip:** For your security, the page shows the same message whether or not an account exists for the email you entered.

## Session expired

Your session ends after 8 hours, or when you sign out. Bold IDP then shows **Session Expired**. Click **Go to Login** and sign in again.

## Sign out

Click your name or initial at the bottom of the menu, then click **Sign out**.

## The Home page

After you sign in, the **Home** page opens.

![The Bold IDP Home page: Schemas card, key figures, an upload area and the processing pipeline.](../../../assets/screenshots/home.png)

| Area | What it tells you |
|---|---|
| **Today** | **Documents today**, the **Straight-through rate** (documents approved without a person), documents **Waiting for review** and the **Average time to complete**. |
| **Pipeline right now** | How many documents are at each processing stage at this moment. |
| **Needs your attention** | Documents that failed or wait for your review. Click **Review** or **View** to open one. **All clear.** means there is nothing to do. |
| **Documents per day** | How many documents arrived on each recent day. |
| **Upload documents** | Drop PDF, JPG or PNG files here to upload them. Bold IDP picks the document type automatically. |

**Note:** What you see depends on your roles. For example, a Document Processor does not see review counts. Schema designers also see a shortcut to **Schemas**.
