# Sign-in, Session, Invitation and Password Reset

Spec format: leaf-v3
Specification ID: C-AUTH
Domain: identity
Repository: client
Status: AS-BUILT (product approval of the leaf is pending)

What a signed-in user may see is S-MR. User administration is C-ADMIN. Design history: `openspec/specs/identity/S-010/`.

## 1. Files

| Concern | Path |
|---|---|
| Pages | `src/modules/authentication/pages/` |
| Sign-in, session, sign-out | `src/services/auth.service.ts` |
| Token storage | `src/services/httpBase.ts` |
| Invitation, reset API | `src/services/invitation.service.ts`, `src/services/passwordReset.service.ts` |
| 401 and 403 handling, session re-read | `src/app/providers/SessionExpiryBridge.tsx`, `src/services/sessionExpiry.ts` |
| Restore before first render | `src/store/index.ts` |

## 2. Sign-in

`POST /auth/login {email, password}` returns `accessToken`, `expiresOn`, `user`, `tenant`.

- Client checks (react-hook-form + Zod): email required and well formed, password required.
- Success: token to localStorage, session to sessionStorage, Redux `auth` and `tenant` set, then go to `state.from` or `/dashboard`. `from` must start with `/` and is a path only, so query strings are lost.
- 400 or 401 shows the server text, or "Email or password is incorrect.". `Failed to fetch` shows "The server cannot be reached. Check that the Bold IDP service is running.".
- `expiresOn` is not stored or used. Expiry is noticed only through a 401.
- Development builds pre-fill the demo account. Every build, production included, shows a "Demo credentials" box (CG-08).
- Mock mode accepts `demo.user@bold-idp.local` or the mock user's email with the demo password.

## 3. Session

- A reload restores the session from sessionStorage, and only when the token exists. A new tab has the token but no session, so it starts at `/login`.
- `restoreSession` lays the saved user over `mockUser`, so a field missing from the saved session takes a mock value until the first re-read.
- While signed in, `GET /auth/session` runs at start, on window focus, every 5 minutes, after a 403 outside `/auth/*`, and when an administrator saves their own user. One read runs at a time, and a late answer after sign-out is ignored. A failed re-read never signs the user out.
- The re-read replaces the user in Redux and keeps an active test role (S-RBAC-DEMO).
- 401 on any request through the shared clients except login: clear storage, clear `auth` and `tenant`, go to `/session-expired`. Parallel 401s act once. The React Query cache is not cleared on this path; it is on sign-out.

## 4. Invitation (`/accept-invitation?token=`)

1. `POST /auth/invitations/inspect {token}` returns `Valid`, `Expired` or `Invalid`, with name, email and expiry when valid. It does not use the token.
2. `POST /auth/invitations/accept {token, password, confirmPassword}`.

No token, Invalid, Expired, or a `token` field error shows a dead-end card that tells the user to ask their administrator. Password rules are checked by the server only; `password` and `confirmPassword` errors appear on their fields. The hint reads "At least 8 characters, with a letter and a number.". Success links to sign-in; it does not sign in.

## 5. Password reset

- `/forgot-password`: `POST /auth/forgot-password {email}`. The same confirmation shows whether or not the account exists. Do not add text that reveals it.
- `/reset-password?token=`: `POST /auth/password-reset/inspect`, then `POST /auth/reset-password`. Same states as the invitation page, but the dead end links to a new request. Success says the user was signed out everywhere.

The self-service link is described as valid for one hour, administrator links for 24 hours, and invitations for 14 days. These texts are written in the client; the server owns the real limits.

## 6. Edge cases

- Inspect queries use `staleTime: Infinity` and no retry; "Try again" refetches.
- `SessionExpiredPage` is public and has no return path; after sign-in the user lands on the dashboard.
- With storage blocked, `writeAuthToken` fails silently, so later calls have no token and answer 401.

## Acceptance Criteria

- AC-1 Wrong credentials show one message and store nothing.
- AC-2 A reload on a protected deep link keeps the user there; after sign-out it goes to `/login`.
- AC-3 Several 401s at once navigate once.
- AC-4 An expired or used link never shows the password form.

Tests: `src/modules/authentication/pages/*.test.tsx`, `src/services/*.test.ts*`, `src/app/routing/*.test.tsx`, `src/app/providers/*.test.tsx`.

# Implementation Log

| Date | Task | Work item | Type | What changed | Sections updated |
|---|---|---|---|---|---|
| 2026-12-22 | SPEC-REVIEW | not assigned | docs | First version, written from the source at commit 6f0fd84. No code change. Tests NOT RUN | All |
