# BE-10 — Post-resolution feedback
**Side:** Backend · **Blocked by:** BE-08

## Slice outcome
A complainant can submit a 1–5 rating (+comment) once on their own `RESOLVED`/`CLOSED` ticket.

## Read before starting
`state.md` · Addendum D-14.7, D-18, D.1 · Spec `03` §3.2.3 (`/feedback`), §3.5 (feedback rules), §3.6 (`FEEDBACK_ALREADY_SUBMITTED`)

## Acceptance criteria
- [x] `POST /tickets/:id/feedback` `{rating 1–5 int, comment?≤1000}` by owner of `RESOLVED|CLOSED` ticket ⇒ `201` TicketDetail with `feedback{rating,comment,submittedAt}`.
- [x] Second call (even concurrent — use conditional update on `feedback.submittedAt:null`) ⇒ `409 FEEDBACK_ALREADY_SUBMITTED`.
- [x] Ticket in any other status ⇒ `400 VALIDATION_ERROR` ("Feedback allowed only on resolved or closed grievances.").
- [x] Not the owner / other roles ⇒ `403 RBAC_FORBIDDEN`; ADMIN ⇒ `403`.
- [x] Audit `TICKET_FEEDBACK_SUBMITTED` (metadata `{rating}` only, no comment text); `lastActivityAt` bumped.
- [x] `actions.canSubmitFeedback` true only for owner, status ∈ {RESOLVED,CLOSED}, feedback not yet submitted.
- [x] Committee roles see `feedback` in detail; feedback survives reopen (D-14.7).

## Files touched
`modules/tickets/{ticket.service,ticket.routes,ticket.schemas,ticket.policy}.js`, tests.
