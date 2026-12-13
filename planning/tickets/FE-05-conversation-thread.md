# FE-05 — Conversation thread
**Side:** Frontend · **Blocked by:** FE-04, BE-11

## Slice outcome
Users read the public/internal conversation and post replies or internal notes; internal notes are visually distinct and the composer adapts to the role.

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.1 (CalloutBox), §4.2, **§4.4 Page 5** ("Communication & Internal Notes" block) · Addendum D-13, D-14.5, D-19, D-20, D.1 (`Message`, `actions`)

## Scope
`components/ticket/ConversationThread.jsx` + `MessageComposer.jsx` mounted in `ConversationSlot`; `api/tickets.api.js` (`messages`, `postMessage`). Visibility of controls driven only by `ticket.actions`.

## Acceptance criteria
- [ ] Messages ascending with sender name, designation, role label, IST time; internal notes rendered in `CalloutBox` labelled "Internal Note — Committee Only"; complainant messages marked via `isComplainant`.
- [ ] Composer: textarea (1–4000, counter); radio **Public Reply / Internal Note** rendered only if `actions.canPostInternalNote` (complainants never see it); hidden entirely if neither post action allowed; `Post Message` button ≥140×44 bottom-right.
- [ ] After posting: list refreshes; if response indicates ticket status changed (WAITING→IN_PROGRESS) the page `reload()`s so meta/timeline update.
- [ ] `409 TICKET_CLOSED` ⇒ composer replaced by a read-only notice; field errors displayed inline.
- [ ] Pagination/"Load earlier" when >limit.
- [ ] COMMITTEE_STUDENT view never shows ids/emails (renders only DTO name/designation).
- [ ] RTL tests: composer per role/actions fixture, internal note styling, post success/failure, auto-resume reload.

## Files touched
`frontend/src/components/ticket/*`, `api/tickets.api.js`, `pages/shared/GrievanceDetailPage.jsx` (only to pass props into the slot).
