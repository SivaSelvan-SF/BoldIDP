# Bold IDP
# Screen Catalog
# UI/UX Screen Inventory

Version: 2.0  
Status: AS-BUILT (client code at commit 6f0fd84)  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the complete screen inventory for the Bold IDP client application.

It is the authoritative screen scope reference for AI-generated UI implementation.

---

# 2. Module Structure

The sidebar and in-page navigation are in `Navigation-Specification.md`. Routes and guards are in C-FOUNDATION section 2.

---

# 3. Screen Catalog

State: Live, Legacy (routed, replaced by another screen), Demo (sample data), Not built.

| Screen ID | Screen Name | Route | Permission | State | Spec |
|---|---|---|---|---|---|
| SCR-001 | Login | `/login` (also `/forgot-password`, `/reset-password`, `/accept-invitation`) | Public | Live | C-AUTH |
| SCR-002 | Session Expired | `/session-expired` | Public | Live | C-AUTH |
| SCR-003 | Home Dashboard | `/dashboard` | signed in; blocks by role | Live | S-011 |
| SCR-004 | Upload | `/documents/upload` | `Documents.Upload` | Live | C-DOCUMENTS |
| SCR-005 | Documents Repository, document page | `/documents/repository`, `/documents/:documentId` | signed in | Live | C-DOCUMENTS |
| SCR-006 | OCR Viewer | `/processing/ocr` | `Documents.Upload` | Demo | C-PROCESSING |
| SCR-007 | Classification Viewer | `/documents/:documentId/classification` | `Documents.Classify` | Live | C-PROCESSING |
| SCR-008 | Extraction Viewer | `/documents/:documentId/extraction` | signed in | Live | C-PROCESSING |
| SCR-009 | Processing Status | `/documents/:documentId/status` | signed in | Live | C-PROCESSING |
| SCR-010 | Review Queue | `/reviews/queue` (`/review/queue` is Legacy) | `Review.Read` | Live | S-004R |
| SCR-011 | Review Workspace | `/reviews/:reviewId/workspace` (`/review/workbench` is Legacy) | `Review.Read` | Live | S-004R |
| SCR-012 | Analytics | `/analytics` | `Analytics.Read` | Live | S-011 |
| SCR-013 | Integrations | `/integrations` and children | `Integrations.Read`; changes need `Integrations.Manage` | Live | S-009, S-009B to S-009F, C-DESTINATIONS |
| SCR-014 | Monitor | `/monitor`, redirects to Analytics tabs | `Analytics.Read` | Merged into SCR-012 | S-011 |
| SCR-015 | Administration | `/admin` | any admin permission | Live | C-ADMIN |
| SCR-016 | User Management | tab in `/admin` | `Admin.Users.Manage` | Live | C-ADMIN |
| SCR-017 | Tenant Management | `/admin/organizations` | signed in | Not built (placeholder page) | none |
| SCR-018 | Security and Audit | tab in `/admin` | `Admin.Audit.Read` | Live | C-ADMIN |
| SCR-019 | Settings | `/admin/settings` | signed in | Not built (placeholder page) | none |
| SCR-020 | Mobile Upload | none | Public | Not built | CLIENTPKG-016 |
| SCR-021 | Schemas | tab in `/admin`, `/admin/schemas`, `/admin/schemas/:packageId` | `Schema.Read`; changes need `Schema.Manage` | Live | S-005R |
| SCR-022 | AI and LLM | tab in `/admin` | `Admin.Ai.Manage` | Live | C-ADMIN |

Also routed: `/processing/validation` and `/review/approvals` (Demo), `/documents/:documentId/review` (Legacy), `/documents/:documentId/audit` (placeholder).

---

# 4. Scope Rules

- every implemented screen must appear in this catalog
- every catalog entry must map to a route and permission rule
- workbench screens must use the approved workbench layout
- preview and extraction screens must preserve the document-centric pattern
- administration screens must preserve the tabbed shell pattern used in the reference UI
- auth screens use the server; sample sign-in exists only with `VITE_BOLD_IDP_USE_MOCKS=true`
- SCR-020, when built, is the one public screen; it is not an auth screen and uses the real token-scoped upload route (CLIENTPKG-016)
- SCR-013 is specified by `docs/integrations/` and CLIENTPKG-012 to CLIENTPKG-015; the Integrations pages are SCR-013 sub-views, not separate catalogue entries

---

# 5. Acceptance Criteria

- AI can infer the full application scope from this catalog
- screen naming remains stable across prompts and implementation
- missing screens are treated as specification defects
- module and submodule naming stays aligned with the reference UI shell and page structure