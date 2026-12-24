# S-RBAC-DEMO Temporary Role Switch (Testing Only)

Spec format: leaf-v3
Specification ID: S-RBAC-DEMO
Domain: access-control
Repository: client
Status: TEMPORARY. Remove once role-based testing for all five roles is complete.
Requirement: openspec/specs/identity/S-010-IMPL (role-based access through `canAccess`)

## 1. Scope

- A "Switch role (testing)" dropdown inside the account menu, which the chevron on the signed-in user block opens.
- The list starts with "Signed-in roles" for every user, which returns to the real roles, followed by the five roles in display order.
- Choosing a role makes the browser act as a user who holds only that role, with the permissions the server grants it. The menu, page guards, Admin tabs and Home blocks change at once.
- The real signed-in roles are kept, so the switch can return to them. When the client re-reads the session from the server, an active test role stays selected and the real roles behind it are updated.
- Out of scope: any server change. The server checks the real session on every request, so the switch cannot grant access the user does not have.

## 2. Acceptance Criteria

- AC-1: The dropdown lists exactly the five roles. It starts on "Signed-in roles".
- AC-2: Choosing a role updates the displayed role and the permissions used by the access checks.
- AC-3: Choosing "Signed-in roles" restores the real roles and permissions. Choosing the user's own role from the list applies the test permissions of that role instead.
- AC-4: Moving between pages, which re-reads the session, keeps the chosen test role.
- AC-5: The feature is isolated, so it can be removed cleanly: `shared/components/TestRoleSwitch.tsx`, its use in `ProfileMenu.tsx`, `app/access/testRoleSwitch.ts`, `keepTestRole` in `SessionExpiryBridge.tsx`, and `testRoleOriginal` in `store/authSlice.ts`.

## 3. Security

This is a client-only testing aid. The server remains the authority for authorization. It has no feature flag and is included in production builds (CG-09).

The permission lists in `testRoleSwitch.ts` are copies of the server map. The Tenant Administrator copy lacks `Admin.Ai.Manage` and `Review.Override`.

# Implementation Log

| Task | Date | Change |
|---|---|---|
| T-role-switch | 2026-11-25 | Added the test role switch to the profile section (single-role model). |
| T-273473 | 2026-11-29 | Rebuilt on S-010-IMPL `canAccess`: several roles, "Signed-in roles" option, test role kept when the session is re-read. |
| T-273473 | 2026-11-30 | Moved into the account menu; the sidebar shows avatar, name and highest role only. |
| 572452 | 2026-12-01 | Admin tab resets to Users on re-entry; Admin heading text hides 'People, access' for Schema Designer; Permission removed from audit categories; Reprocess hidden on Failed document view; destination notice auto-closes (3 s) with close icon; test-connection close icon aligned. Server admin controllers already enforce policies. |
| SPEC-REVIEW | 2026-12-22 | Docs only: option list, removal points and permission copies checked against the code at 6f0fd84. |
