# FE-03 — Committee dashboard
**Side:** Frontend · **Blocked by:** FE-01, BE-07

## Slice outcome
Committee members see their scoped queue ("Committee Queue" and "Assigned to Me") with KPI cards, filters and masked complainant column.

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.1, §4.2, **§4.4 Page 4** wireframe, §4.2 "Privacy Enforcement in UI" · Addendum D-13, D-19, D-26, D.1 (`Summary` incl. `unassigned`), D.2 · Spec `01` §1.2.2

## Scope
`pages/committee/CommitteeDashboard.jsx` (single component; props/route decide `assignedToMe`: `/committee` all, `/committee/assigned` preset), committee switcher for users with >1 committee (uses `committeeId` param, names from `AuthUser.committeeIds` ↔ `GET /committees`), `api/catalog.api.js` additions (`committees`).

## Acceptance criteria
- [ ] Title "Committee Redressal Queue — <Committee name>" + one subtitle; committee dropdown only when >1 committee.
- [ ] 4 KPI cards: Unassigned, In Progress (ASSIGNED+IN_PROGRESS), Waiting on User, Resolved — from `/tickets/summary?committeeId=`.
- [ ] Filters: Status, Priority, and segmented `All Cases | My Cases` (mirrors the two routes); filter changes call the API (server-side) and reset to page 1.
- [ ] Table ≤6 columns: Ticket ID, Subject, Complainant, Priority, Status, Updated (+ row link). Complainant cell renders exactly `name (designation)` from the DTO; the component never reads `email/phone/...` (test: a COMMITTEE_STUDENT mock payload with extra fields ⇒ nothing extra rendered).
- [ ] `COMMITTEE_FACULTY` sees the same columns (identity details live on the detail page).
- [ ] Urgent priority rows use the crimson accent text (no emoji/pills).
- [ ] Empty, loading, error states; pagination.
- [ ] RTL tests: both routes, filters → query params, masked rendering, multi-committee switch.

## Files touched
`frontend/src/{pages/committee,api/catalog.api.js,App.jsx (route wiring)}`.
