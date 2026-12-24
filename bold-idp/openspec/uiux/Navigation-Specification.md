# Bold IDP
# Navigation Specification
# UI/UX Navigation Baseline

Version: 2.0  
Status: AS-BUILT for sections 3 to 6 (client code at commit 6f0fd84)  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the approved navigation hierarchy for the Bold IDP client application.

It is the single source of truth for route group naming, menu structure, and visible navigation entry points.

The shell is a grouped navigation rail on the left, a top bar with the theme toggle, and a profile menu at the bottom of the rail.

---

# 2. Navigation Principles

- navigation shall be role-aware
- hidden modules must not be visible
- tenant-specific menus must respect tenant configuration
- navigation should reflect user experience and workflow
- navigation labels must be stable and user friendly
- navigation hierarchy shall map to approved screens and routes
- permissions shall be enforced at the navigation and route layers

---

# 3. Navigation Hierarchy

Sidebar (`src/shared/components/Navigation.tsx`). An entry is not rendered without its permission.

| Group | Entry | Route | Permission |
|---|---|---|---|
| Work | Home | `/dashboard` | none |
| Work | Documents | `/documents/repository` | none |
| Work | Review (with count badge) | `/reviews/queue` | `Review.Read` |
| Connect | Integrations | `/integrations` | `Integrations.Read` |
| Operate | Analytics | `/analytics` | `Analytics.Read` |
| Operate | Administration | `/admin` | any of the four in section 5 |

Reached from inside a page, not from the sidebar: Upload (from Home and Documents), document page, status, extraction and classification viewers, review workspace.

# 4. In-page Navigation

| Page | Sub-pages |
|---|---|
| Integrations (side navigation) | All sources, Email, Watched folders, SFTP, REST API, SharePoint and Cloud storage (Coming soon), Destinations, Deliveries, Environment variables |
| Analytics (tabs in the URL) | Insights, Live health, Transactions, Errors |
| Administration (tabs) | C-ADMIN section 1 |

`/monitor` redirects to Analytics.

# 5. Route and Permission Map

The full route table with guards is C-FOUNDATION section 2 (`openspec/specs/platform/client-foundation/spec.md`). Permission names are the server's, for example `Documents.Upload`; the older keys (`dashboard.view`, `documents.upload`, `users.manage`) are not used anywhere in the code.

| Admin area | Permission |
|---|---|
| Users, roles | `Admin.Users.Manage` |
| Schemas | `Schema.Read` to open, `Schema.Manage` to change |
| AI and LLM | `Admin.Ai.Manage` |
| Security log | `Admin.Audit.Read` |

Not built: subscription and usage, IP restrictions, data retention, search box in the top bar, Ask Bold AI, notifications, preferences.

---

# 6. User Context Navigation

The profile menu at the bottom of the sidebar shows the user and the highest role, the temporary role switch (S-RBAC-DEMO) and Sign out.

---

# 7. Navigation Rules

## 5.1 Role Awareness

Only navigation entries allowed by role may be shown.

## 5.2 Tenant Awareness

Tenant-specific items shall respect tenant configuration and feature availability.

## 5.3 Experience Grouping

Navigation shall be grouped by experience, not only by backend module.

## 5.4 Shell Layout Rules

- The sidebar shall include a brand block at the top, grouped sections in the middle, and user / tenant context at the bottom.
- (target, not built) The top bar shall keep the search box and action buttons on one row on desktop viewport widths.
- The primary shell shall visually match the approved reference HTML before new module work is introduced.
 - The sidebar shall expose the primary application destinations as actual click targets, not visual placeholders.
 - Each sidebar item shall route to a renderable screen or an approved in-app fallback page.
 - The administration surface shall use a tabbed in-page module pattern rather than nested sidebar items.

## 5.5 Route Consistency

Navigation labels shall map predictably to routes and page titles.

## 5.6 Visibility Rules

Disabled or unauthorized sections shall be hidden rather than shown as dead links.

---

# 8. Navigation-to-Experience Mapping

| Navigation Item | Experience Owner |
|---|---|
| Home Dashboard | Analytics Agent |
| Documents | Extraction Agent |
| Review Workbench | Workflow Agent + Extraction Agent |
| OCR Viewer | OCR Agent |
| Classification Viewer | Classification Agent |
| Extraction Viewer | Extraction Agent |
| Integrations | Integration Agent |
| Monitor | Analytics Agent |
| Administration | Tenant Agent |
| AI Assistant | Analytics Agent |
| Schema Designer | Classification Agent + Extraction Agent |

Planning ownership only. AI Assistant is not built; Schema Designer is the Schemas tab in Administration.

---

# 9. Acceptance Criteria

- menu hierarchy is consistent across screens
- unauthorized items are hidden
- tenant configuration influences navigation correctly
- route labels and menu labels remain aligned
