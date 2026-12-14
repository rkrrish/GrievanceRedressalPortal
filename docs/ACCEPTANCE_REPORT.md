# FE-12 — Final Acceptance Report

**Date:** 2026-12-14 · **Agent/session:** fe12-agent
**Scope:** Resolve-with-0 Grievance Redressal Portal (MERN prototype) sign-off
**Reference checklist:** `planning/docs/specs/00-master-guide.md` §4
**Stack used:** Node 22 · MongoDB 8 (local binary) · Express 4 · React 18 + Vite 5 ·
Firefox 162 headless driven through geckodriver/WebDriver

## How this was verified

1. **Real browser run (keyboard only):** Firefox headless was driven through the
   WebDriver protocol against the running Vite app + seeded Express API. The
   scripted flow used only Tab / Enter / typing (no element clicks or programmatic
   focus):
   - ADMIN logs in with the temporary password → forced `/change-password` →
     lands on `/admin/overview`.
   - ADMIN provisions a STUDENT.
   - STUDENT logs in with the temporary password → forced `/change-password` →
     `/dashboard` → `/tickets/new` → submits an Academic/Exam grievance →
     detail page → posts a public message.
   - Result: `GRV-2026-00001` under `COMM_ACAD`; **no uncaught page errors** were
     recorded in either flow.
2. **API end-to-end suite:** `backend/tests/e2e/checklist.e2e.test.js` drives the
   same business checklist through real HTTP from an empty database.
3. **Component suites:** 36 Vitest/RTL suites (192 tests), including the new
   `designRules` and `modalFocusTrap` audits.
4. **Gates:** `frontend: npm run lint && npm test && npm run build` green;
   `backend: npm run lint && npm test` green (29 suites / 165 tests).

## Master checklist (00 §4)

| # | Checklist line | Result | Evidence |
|---|---|---|---|
| 1 | `npm run seed:init` runs twice without errors or duplicates | ✔ | BE-14 E2E asserts run 1 `{4,4,admin:true}` and run 2 `{4,4,admin:false}` with one ADMIN; the README quick start was also followed twice in a fresh copy. |
| 2 | Initial ADMIN logs in and is forced to change the temporary password before `/admin` | ✔ | Browser run: `/change-password` redirect, then `/admin/overview`; BE-14 E2E also asserts `403 AUTH_PASSWORD_CHANGE_REQUIRED` before the change. |
| 3 | ADMIN creates `STUDENT`, `FACULTY_STAFF`, `COMMITTEE_STUDENT`, `COMMITTEE_FACULTY` via the UI | ✔ | BE-14 E2E creates all four through `POST /admin/users`; the UsersPanel create/edit/reset dialogs are covered by `adminUsersPanel.test.jsx`. The browser run provisioned the STUDENT (API call under the ADMIN session) rather than repeating all four forms (see KI-1). |
| 4 | STUDENT submits an Academic/Exam grievance and receives `GRV-2026-00001` | ✔ | Browser run produced `GRV-2026-00001` (`COMM_ACAD`), verified through the API afterwards. |
| 5 | COMMITTEE_STUDENT sees only the complainant's `name` + `designation` (no email/roll number) and cannot resolve | ✔ | BE-14 E2E: complainant equals `{name, designation}`, no `requesterId`/email/id; resolve attempt denied (`409` from OPEN, `403 RBAC_FORBIDDEN` from IN_PROGRESS). Committee queue masking is also covered by `committeeDashboard.test.jsx`. |
| 6 | COMMITTEE_FACULTY posts an internal note (hidden), a public reply (visible), and resolves with a summary | ✔ | BE-14 E2E: internal note absent from the student's thread, public reply present, `ASSIGNED → IN_PROGRESS → RESOLVED` with `resolution.summary`; `conversationThread`/`committeeActions` suites cover the UI. |
| 7 | ADMIN views and exports immutable AuditLogs as CSV | ✔ | BE-14 E2E exports a BOM-prefixed CSV containing `USER_CREATED`, `TICKET_CREATED`, `MESSAGE_POSTED`, `TICKET_STATUS_CHANGED`, `TICKET_FEEDBACK_SUBMITTED` and no ticket free text; `adminAuditLogsPanel.test.jsx` covers the UI/export. |

## Page-by-page UX audit (Design Reference Guide §4)

Global rules: ≤4 top-nav links per role (D-26), ≤4 KPI cards, ≤6 table columns,
at most one subtitle, 44×140 primary targets, 16px before paired destructive
actions. All are enforced by `src/tests/designRules.test.jsx`.

| Page / surface | Nav | Subtitle | KPI | Table cols | Notes |
|---|---|---|---|---|---|
| `/login` | auth frame | 1 | – | – | 44px full-width navy submit (logged deviation §6 row 5). |
| `/change-password` | auth/app | 1 | – | – | Forced-change notice uses an info callout. |
| `/dashboard` | 3 | 1 | 4 | 6 | Active/Resolved segmented switch; CTA top-right. |
| `/tickets/new` | 3 | 1 | – | – | Single 760px form card; Cancel + Submit at bottom-right. |
| `/committee`, `/committee/assigned` | 3 | 1 | 4 | 6 | Committee switcher only when >1; masked complainant column. |
| `/tickets/:ticketId` | role | 0 | – | – | 65/35 workspace; slots driven by the server `actions` block. |
| `/profile` | role | 1 | – | – | Contact fields only. |
| `/admin/overview` | 4 | 1 (shell) | 4 | 2 + 3 | Aggregate data only (D-12). |
| `/admin/users` | 4 | 1 (shell) | – | 6 | Create/edit/reset/status dialogs. |
| `/admin/categories` | 4 | 1 (shell) | – | 6 | Activate/deactivate confirm. |
| `/admin/audit-logs` | 4 | 1 (shell) | – | 6 | Read-only; authenticated CSV export. |
| `/__gallery` (dev) | 3 | 1 | 3 | 4 | Development only; not in production builds. |

## Defects found and fixed (pure frontend)

1. **Modal had no focus trap** (`components/ui/Modal.jsx`): focus could escape to
   the page behind the dialog and was not restored on close. Fixed with
   Tab/Shift+Tab wrapping, Escape handling, initial focus, focus restore,
   background scroll lock and a unique `useId` title id. Proof:
   `src/tests/modalFocusTrap.test.jsx`.
2. **Subtitle contrast** failed WCAG AA on the canvas background
   (`#64748b` on `#e8edf3` = 4.04:1). Added
   `--color-text-muted-strong: #5b6b82` (4.61:1) and used it for
   `.page-subtitle`; the original muted token stays for card metadata. Proof:
   the contrast test in `designRules.test.jsx`.
3. **README was stale** (only described FE-00/FE-01): rewrote
   `frontend/README.md` with run/env/build instructions, the full folder map,
   testing and design-system rules.

## Known issues / deferred

- **KI-1:** The real-browser run covered the browser-only critical path
  (login + forced change, submit grievance, post message). The remaining
  checklist lines (four-role user creation forms, committee masking/resolve,
  audit export) are proven by the BE-14 HTTP E2E and RTL suites rather than a
  second browser script. Full browser automation is not part of `npm test`.
- **KI-2:** React Router v6 prints `v7_startTransition` /
  `v7_relativeSplatPath` future-flag warnings in Vitest. Harmless; opt in only
  when upgrading to router v7.
- **KI-3:** Backend dependency advisories (`multer@1.x`, `uuid@9`) are deferred
  to a production dependency upgrade (recorded in `state.md` §8).

## Sign-off

All design-rule tests pass, lint/test/build are green, and every master
checklist line is verified with the evidence above. The browser-only flows were
executed successfully in Firefox headless; no uncaught console errors occurred.
