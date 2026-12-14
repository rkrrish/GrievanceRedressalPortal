# BE-07 — Committee & admin visibility, identity masking
**Side:** Backend · **Blocked by:** BE-06

## Slice outcome
Committee members see their committee queue and tickets; `COMMITTEE_STUDENT` gets masked complainant identity; `COMMITTEE_FACULTY` gets full profile; ADMIN gets metadata-only lists and is blocked from content.

## Read before starting
`state.md` · Addendum D-12, D-13, D-19, D.1, D.2 · Spec `01` §1.2.2 (privacy rule), §1.2.3 · `03` §3.2.3, §3.3 Flow B step 5

## Scope
Extend `tickets` module only: committee-scoped `list/getById/summary`, `ticket.dto.js` role variants, central `maskActor` / `toActor` helpers in `modules/tickets/actor.dto.js` (also used later by messages/history).

## Acceptance criteria
- [x] `COMMITTEE_STUDENT` list/detail ⇒ `complainant:{name,designation}` **only**; response JSON contains none of: `requesterId, email, phone, department, institutionalId, userId, passwordHash` (automated deep-scan test over list+detail).
- [x] `COMMITTEE_FACULTY` ⇒ `complainant` with `id,name,designation,email,phone,department,institutionalId`.
- [x] Committee users see only tickets with `committeeId ∈ user.committeeIds`; ticket of another committee ⇒ `403 RBAC_FORBIDDEN`. `committeeId` query param outside scope ⇒ `403`.
- [x] Filters: `status` (CSV), `priority` (CSV), `categoryId`, `committeeId`, `assignedToMe=true`; sort `lastActivityAt` desc; pagination.
- [x] `summary` for committee ⇒ `Summary` incl. `unassigned` (D.1) scoped to committee(s)/`committeeId`.
- [x] `ADMIN` `GET /tickets` ⇒ metadata-only items (no `subject`, `description`, complainant, assignee); `GET /tickets/:id` and `/summary` ⇒ `403 RBAC_FORBIDDEN`.
- [x] `assignee` rendered via `toActor` (id omitted for COMMITTEE_STUDENT).
- [x] Complainant behaviour from BE-06 unchanged (regression tests).

## Files touched
`modules/tickets/{ticket.service,ticket.dto,ticket.access,actor.dto}.js`, `modules/users/index.js` (add `findPublicProfiles(ids)` if missing), tests.
