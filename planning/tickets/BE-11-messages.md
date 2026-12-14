# BE-11 — Messages & internal-note isolation
**Side:** Backend · **Blocked by:** BE-08

## Slice outcome
Complainants and committee members converse on a ticket; internal notes are invisible to complainants at the **query level**; a complainant reply auto-resumes a `WAITING_FOR_INFORMATION` ticket.

## Read before starting
`state.md` · Addendum D-09, D-12, D-13, D-14.5, D-18, D-19, D-20, D.1 (`Message`) · Spec `02` §2.2.6 · `03` §3.2.4, §3.5 (message rules) · `01` §1.2.3

## Scope
New module `modules/conversations/` (messages part): `TicketMessage` model (immutable plugin), `conversations.postMessage`, `conversations.listMessages`, routes `GET|POST /tickets/:ticketId/messages`. Uses `tickets` public interface (`loadTicketForUser`, `getPolicy`, `transition`) only. Extend `ticket.policy` (`canPostMessage`) and `actions.canPostPublicReply/canPostInternalNote`.

## Acceptance criteria
- [x] Complainant (owner): can post public; `isInternal:true` ⇒ `403 INTERNAL_NOTE_FORBIDDEN`; `GET` never returns internal messages (DB filter `isInternal:false`, tested with seeded internal rows).
- [x] `COMMITTEE_FACULTY` (in scope): public + internal on any committee ticket. `COMMITTEE_STUDENT`: internal on any committee ticket; public only if `currentAssigneeId===self` ⇒ else `403 RBAC_FORBIDDEN`.
- [x] ADMIN ⇒ `403`. Other committee ⇒ `403`. `CLOSED` ticket ⇒ `409 TICKET_CLOSED`.
- [x] `body` 1–4000 trimmed; `isInternal` optional default `false`.
- [x] Complainant public message while `WAITING_FOR_INFORMATION` ⇒ ticket becomes `IN_PROGRESS` (history row by that user) and the response includes the updated ticket status (`{message, ticketStatus}`).
- [x] List ascending by `createdAt`; paginated (limit ≤50); `sender` via `toActor` (id omitted for COMMITTEE_STUDENT; `isComplainant` flag set).
- [x] No update/delete route exists; model-level update attempt throws `IMMUTABLE_RECORD`.
- [x] Audit `MESSAGE_POSTED` with `metadata{messageId,isInternal}`, never `body`; `lastActivityAt` bumped.

## Files touched
`modules/conversations/*`, `modules/tickets/{ticket.policy,index}.js`, `routes/v1/index.js`, tests.
