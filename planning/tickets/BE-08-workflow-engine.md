# BE-08 — Workflow engine: FSM, history, auto-close
**Side:** Backend · **Blocked by:** BE-07

## Slice outcome
Every status change goes through one validated, race-safe path. History timeline endpoint works. Lazy auto-close is live. Ticket detail now returns the server-computed `actions` block so the UI never re-implements rules.

## Read before starting
`state.md` · Addendum D-09, D-12, D-13, D-14 (**all**), D.1 (`actions`, `HistoryEntry`), D.3 · Spec `03` §3.4 (matrix), §3.5 (transition rules) · `01` §1.2.3 · `00` §2 (auto-close)

## Scope
**In:** `constants/ticketStatus.js` (full FSM map as data), `modules/tickets/ticket.policy.js` (pure functions D.3), `ticket.fsm.js`, `tickets.transition(user, ticketId, {toStatus,reason?,resolutionSummary?})`, real `autoCloseExpired`, `POST /tickets/:id/transitions`, `GET /tickets/:id/history` (status entries now; ASSIGNMENT entries appear when BE-09 lands), `actions` in detail DTO (assign/priority/feedback flags default `false` until their tickets extend policy).
**Out:** assignment (BE-09), priority (BE-09), feedback (BE-10), messages (BE-11).

## Public interface additions (`tickets/index.js`)
`transition(user, ticketId, payload)`, `getPolicy()` → `{ canPostMessage, canUpload, allowedTransitions }` (for BE-11/12), `loadTicketForUser(user,id)`, `autoCloseExpired(filter)`.

## Acceptance criteria
- [x] Every row of `03 §3.4` (with D-14 edits) is covered by a parametrized test: allowed role+state+payload ⇒ `200 TicketDetail`; anything else ⇒ `409 TICKET_INVALID_TRANSITION`.
- [x] `toStatus:'ASSIGNED'` via transitions ⇒ `409 TICKET_INVALID_TRANSITION` (D-14.1).
- [x] Payload rules: `RESOLVED` needs `resolutionSummary` 20–3000; `WAITING_FOR_INFORMATION`/`REOPENED` need `reason` 15–1000 ⇒ `400 VALIDATION_ERROR` otherwise.
- [x] `COMMITTEE_STUDENT` only `ASSIGNED→IN_PROGRESS`, `IN_PROGRESS→WAITING_FOR_INFORMATION`, only as assignee; attempting `RESOLVED` ⇒ `403 RBAC_FORBIDDEN`.
- [x] Complainant may transition only own ticket (`WAITING→IN_PROGRESS`, `RESOLVED→CLOSED|REOPENED`); wrong committee/ownership ⇒ `403 RBAC_FORBIDDEN`.
- [x] Reopen: > window or `reopenCount >= MAX_REOPENS_ALLOWED` ⇒ `409 TICKET_REOPEN_POLICY_VIOLATION`; success increments `reopenCount`. Window/limit read from env (test by overriding env, not hard-coded 7/2).
- [x] Resolve sets `resolvedById/At/summary`; close sets `closedAt`.
- [x] Concurrency: two simultaneous different transitions from the same state ⇒ exactly one succeeds, the other `409` (CAS test).
- [x] Each transition appends immutable `TicketStatusHistory` (actor id/role, reason) + audit `TICKET_STATUS_CHANGED` (state whitelist only) + bumps `lastActivityAt`.
- [x] Auto-close: a `RESOLVED` ticket past the window becomes `CLOSED` on next detail/list/summary call, history actor `SYSTEM` (`changedById:null`), audit `TICKET_AUTO_CLOSED`; ≤50 rows/call; idempotent.
- [x] `GET /tickets/:id/history` ascending; actor DTO obeys masking (D-19); system rows show `{name:'System',role:'SYSTEM'}`; ADMIN ⇒ `403`.
- [x] `actions.allowedTransitions` for each role/state equals what `transition` would accept (property-style test iterating role×status).

## Files touched
`constants/ticketStatus.js`, `modules/tickets/*`, tests.
