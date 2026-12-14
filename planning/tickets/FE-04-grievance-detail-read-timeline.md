# FE-04 — Grievance detail (read view + timeline)
**Side:** Frontend · **Blocked by:** FE-01, BE-08

## Slice outcome
Any authorized role opens `/tickets/:ticketId` and sees the two-column workspace: details, description, resolution callout, metadata panel and activity timeline. It is the host page that FE-05…FE-08 extend through named slots.

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.1, §4.2, **§4.4 Page 5** wireframe (and its "Role-Adaptive Action Panel") · Addendum D-12, D-19, D.1 (`TicketDetail`, `HistoryEntry`, `actions`) · Spec `03` §3.2.3

## Scope
`pages/shared/GrievanceDetailPage.jsx` (65/35 layout), `components/ticket/{CaseHeader,CaseDetailsCard,ResolutionCallout,CaseMetaPanel,ActivityTimeline}.jsx`, `hooks/useTicket.js` (fetch + `reload()`), `api/tickets.api.js` (`history`). **Extension slots** (empty containers with stable props, documented in file header): `<ConversationSlot/>` (left-bottom), `<ActionPanelSlot/>` (right, below metadata), `<AttachmentsSlot/>` (inside details card). Later tickets fill them without editing the layout.

## Acceptance criteria
- [x] Header: "< Back to List" (goes to role home list), `GRV-… : Subject` serif title.
- [x] Details card (4px top accent; crimson when priority URGENT): Category, Status (text), Complainant (`name (designation)`; faculty also sees email/phone/department/institutionalId in a labelled block **only if present in DTO**), Description, Official Resolution `CalloutBox` shown only when `resolution` non-null (summary, resolved-by, date).
- [x] Meta panel: Current Status, Priority, Assigned To (or "Unassigned"), Reopen count when >0, feedback summary when present.
- [x] Timeline lists STATUS_CHANGE and ASSIGNMENT entries chronologically with formatted IST times and actors; System actor displays "System".
- [x] ADMIN navigating here sees a friendly "Not available for your role" state (API returns 403) — no content.
- [x] 403 (other committee) / 404 states handled; loading skeleton; no stale data after `reload()`.
- [x] Layout collapses to single column < 900px.
- [x] RTL tests: render per role fixture (complainant / committee student / committee faculty), resolution callout conditional, 403/404 UI, timeline order.

## Files touched
`frontend/src/{pages/shared,components/ticket,hooks,api/tickets.api.js,App.jsx (route wiring)}`.
