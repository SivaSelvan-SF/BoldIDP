---
title: "Rotate and revoke credentials"
description: "Change an API key or HMAC secret without stopping uploads."
---

![If a key may have leaked, regenerate with grace None; otherwise regenerate with a grace period, deploy the new value, then revoke the old one.](../../../assets/flow-rotate.svg)

## Rotate without downtime

1. An administrator opens the API source and clicks **Regenerate** for the API key or the HMAC secret.
2. They choose how long the old value keeps working: **None**, **1 hour**, **24 hours** (default) or **7 days**.
3. The new value is shown once. Store it in your sending system's secret store and deploy.
4. Once your system uses the new value, the administrator can click **Revoke now** to end the old value early.

During the grace period, both the old and the new value are accepted.

## Stop access at once

| Action | Effect on callers |
|---|---|
| Regenerate with grace **None** | The old value stops working immediately. |
| **Disable** the source | Every request gets `403 SourceDisabled` until it is enabled again. |
| **Delete source** | The key and secret are revoked at once. Documents already received are kept. |

**Important:** If a key or secret may have leaked, regenerate it with grace **None**, then check the source's **Requests** list and the audit log for unexpected callers.
