# BE-09 — Assignment & priority
**Side:** Backend · **Blocked by:** BE-08

## Slice outcome
`COMMITTEE_FACULTY` can assign/reassign a ticket to an eligible committee member and change priority; status moves to `ASSIGNED` where required; timeline shows assignments.

## Read before starting
`state.md` · Addendum D-09, D-14.1, D-18, D.1, D.2, D.4 · Spec `02` §2.2.7 · `03` §3.2.3

## Scope
`TicketAssignment` model (immutable plugin) in `tickets`, `tickets.assign()`, `tickets.setPriority()`, routes `POST /tickets/:id/assignments`, `PATCH /tickets/:id/priority`, extend `ticket.policy` (`canAssign`, `canChangePriority`) and `actions`, extend history endpoint with `ASSIGNMENT` entries.

## Acceptance criteria
- [x] Only `COMMITTEE_FACULTY` of the ticket's committee; others ⇒ `403 RBAC_FORBIDDEN`.
- [x] Assignee must be active, role `COMMITTEE_STUDENT|COMMITTEE_FACULTY`, with ticket's `committeeId` in `committeeIds` ⇒ else `400 ASSIGNEE_INVALID`.
- [x] Status behaviour exactly as D-14.1 (OPEN/UNDER_REVIEW/REOPENED ⇒ ASSIGNED with history row; ASSIGNED/IN_PROGRESS/WAITING ⇒ unchanged; RESOLVED/CLOSED ⇒ `409 TICKET_INVALID_TRANSITION`).
- [x] Sets `currentAssigneeId`; appends `TicketAssignment {assignedToId, assignedById, note}`; audit `TICKET_ASSIGNED`; bumps `lastActivityAt`. CAS-safe against concurrent status change.
- [x] Reassignment keeps full assignment history (new row, never update).
- [x] Priority PATCH validates enum, no-op change ⇒ `200` without audit duplicates; audit `TICKET_PRIORITY_CHANGED` with before/after; not allowed on `CLOSED` (`409 TICKET_CLOSED`).
- [x] `actions.canAssign` / `canChangePriority` true only for faculty in scope and non-terminal state.
- [x] `GET …/history` interleaves STATUS_CHANGE and ASSIGNMENT entries chronologically; assignee actor masking per D-19.

## Files touched
`modules/tickets/*`, tests.
