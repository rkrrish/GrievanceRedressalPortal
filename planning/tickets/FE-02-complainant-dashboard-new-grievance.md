# FE-02 — Complainant dashboard & submit grievance
**Side:** Frontend · **Blocked by:** FE-01, BE-06

## Slice outcome
STUDENT/FACULTY_STAFF see KPI cards and their grievances (Active | Resolved), and submit a new grievance with validation (attachments added in FE-08).

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.1, §4.2, **§4.4 Page 2 and Page 3** wireframes · Addendum D-15, D-20, D.1 (`TicketListItem`, `Summary`), D.2 · Spec `03` §3.5 (ticket validation)

## Scope
`api/tickets.api.js` (`list`, `summary`, `create`, `get` — used by later FE tickets too), `pages/complainant/ComplainantDashboard.jsx`, `pages/complainant/NewGrievancePage.jsx`, `hooks/usePaginatedQuery.js`, `api/catalog.api.js` (`categories`).

## Acceptance criteria
- [ ] Dashboard (`/dashboard`): title "My Grievances" + one short subtitle; **4 KPI cards** — Total Submitted, Open / In Review (OPEN, UNDER_REVIEW, ASSIGNED, IN_PROGRESS, REOPENED), Awaiting Reply (WAITING_FOR_INFORMATION), Resolved (RESOLVED+CLOSED) — from `GET /tickets/summary`.
- [ ] Segmented toggle Active | Resolved drives `scope` param; table ≤6 columns (Ticket ID, Subject, Category, Status, Updated, View); row/`>` opens `/tickets/:id`; pagination bar; empty/loading/error states.
- [ ] `+ Submit New Grievance` primary 44px button top-right of header row.
- [ ] New grievance form (`/tickets/new`, max-width 760px): Category (active categories), Priority (default = category default, shown "Medium (Default)" style), Subject (10–150) with counter, Description (20–5000) with counter; bottom-right Cancel + Submit (≥140×44). Client validation mirrors `03 §3.5`; server `details[]` mapped to field errors.
- [ ] Choosing Ragging pre-selects Urgent and disables lower options (D-15).
- [ ] On success ⇒ navigate to `/tickets/:id` with a success banner showing the ticket number.
- [ ] Double-click on Submit sends one request (button disabled while pending).
- [ ] RTL tests: KPI mapping, toggle → param, validation messages, submit success/error.
- [ ] Page contains no more than one subtitle, no decorative badges/emoji.

## Files touched
`frontend/src/{api,hooks,pages/complainant,App.jsx (route wiring only)}`.
