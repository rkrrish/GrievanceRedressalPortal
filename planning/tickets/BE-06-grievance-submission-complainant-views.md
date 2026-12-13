# BE-06 — Grievance submission & complainant views
**Side:** Backend · **Blocked by:** BE-03, BE-05

## Slice outcome
A STUDENT/FACULTY_STAFF can submit a grievance (atomic `GRV-YYYY-NNNNN`), list their own grievances (Active/Resolved), open one, and get KPI summary counts. The `tickets` module, `Ticket`, `Counter`, `TicketStatusHistory` models exist.

## Read before starting
`state.md` · Addendum D-06, D-07, D-09, D-12, D-14.4 (auto-close hook placeholder), D-15, D-22, D-27, D.1, D.2 · Spec `02` §2.2.4, §2.2.5, §2.2.8 · `03` §3.2.3, §3.3 Flow B, §3.5 (ticket rules)

## Scope
**In:** models (`Ticket` incl. `lastActivityAt`, `Counter`, `TicketStatusHistory` w/ immutability plugin and nullable `changedById`), `tickets.service` (`create`, `list`, `getById`, `summary`), DTO builders (`ticket.dto.js` — complainant/own view only for now), `ticket.access.js` with `loadTicketForUser(user, id)` skeleton (complainant scope), routes `POST /tickets`, `GET /tickets`, `GET /tickets/:ticketId`, `GET /tickets/summary` (**register before `/:ticketId`**).
**Out:** committee/admin views (BE-07), transitions (BE-08), `actions` block (BE-08), attachments in detail (BE-12 adds).

## Acceptance criteria
- [ ] `POST /tickets` (STUDENT/FACULTY_STAFF) ⇒ `201 TicketDetail`: status `OPEN`, `committeeId` derived from category (client value ignored), priority per D-15, `ticketNumber` `GRV-<UTC year>-00001`.
- [ ] 20 concurrent creates yield 20 **unique, gapless-or-gapped-but-never-duplicate** numbers (race test).
- [ ] History row `{fromStatus:null,toStatus:'OPEN'}` written; audit `TICKET_CREATED` contains **no** subject/description (D-18).
- [ ] Validation per 03 §3.5 (`subject` 10–150, `description` 20–5000); inactive category ⇒ `400 CATEGORY_INACTIVE`; other roles ⇒ `403 RBAC_FORBIDDEN`.
- [ ] `GET /tickets` for complainants returns only own tickets; supports `scope=active|resolved`, `status`, `priority`, `categoryId`, pagination; sorted by `lastActivityAt` desc; items match `TicketListItem` (no `complainant`).
- [ ] `GET /tickets/:id` own ⇒ detail DTO (`attachments:[]`, no `actions` yet); someone else's ⇒ `403 RBAC_FORBIDDEN`; unknown ⇒ `404`; malformed ⇒ `400`.
- [ ] `GET /tickets/summary` ⇒ `Summary` zero-filled, own tickets only.
- [ ] `tickets/index.js` exposes `router` and `autoCloseExpired(filter)` **as a no-op stub** invoked by list/detail/summary (real logic BE-08).
- [ ] Indexes per `02` (no duplicates per D-07).

## Files touched
`modules/tickets/*` (new), `modules/audit` (uses `record`), `routes/v1/index.js`, tests.

## Handoff
Registry: tickets public interface (`router`, `autoCloseExpired`), DTO builder entry points, test factory `createTicketAs(user, overrides)`.
