---
title: "Frequently asked questions"
description: "Short answers to common questions."
---

## Which file types does Bold IDP accept?

PDF, JPG and PNG, from every source.

## How large can a file be?

50 MB for web uploads, SFTP and API sources by default, and 100 MB for watched folders. Administrators can change the source limits.

## Do imports stop when I close the browser?

No. Email, folder and SFTP checks run on the API server. They stop only if the server stops; see [keep it running on IIS](./deployment/iis).

## Can the same email or file be imported twice?

Not with one server: imported mail is moved or recorded, and files are moved or deleted after import. Running two API servers against the same sources can import twice, so run one instance.

## Does Bold IDP send documents to AI?

Only when an administrator turns on AI. Masking and per-schema exclusion are available. See [AI settings](./ai-settings).

## Can I watch a network share?

Not yet. Use a folder on the server's own disk and share it for scanners.

## What happens to data already exported when I delete a document?

It stays in the destination system. Bold IDP deletes only its own copy and keeps the audit trail.

## Why does a Gmail source need signing in every week?

The Google app is External and in Testing. Use an Internal app, mark it Trusted, or publish it. See [Choose the app type](./email/gmail#choose-the-app-type).
