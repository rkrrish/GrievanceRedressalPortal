# FE-06 — Complainant resolution actions
**Side:** Frontend · **Blocked by:** FE-04, BE-08, BE-10

## Slice outcome
Complainants can Confirm & Close, Reopen (with reason) and submit star feedback from the action panel on their resolved grievances.

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.2 (Fitts's Law: ≥16px separation for destructive/critical buttons), **§4.4 Page 5** "Role-Adaptive Action Panel → STUDENT/FACULTY_STAFF" · Addendum D-14.2–14.3, D-14.7, D.1 (`actions`) · Spec `03` §3.4, §3.5 (transition/feedback)

## Scope
`components/ticket/complainant/{ComplainantActions,ReopenDialog,FeedbackForm}.jsx` mounted in `ActionPanelSlot` when the viewer is the complainant; `api/tickets.api.js` (`transition`, `feedback`).

## Acceptance criteria
- [x] `Confirm & Close` shown iff `actions.allowedTransitions` has `CLOSED`; `Reopen Grievance` iff has `REOPENED` (separated ≥16px from the close button, secondary/danger style); no hard-coded 7-day logic in React.
- [x] Reopen opens a modal with reason (15–1000 chars, counter); on `409 TICKET_REOPEN_POLICY_VIOLATION` shows the server message and refreshes the page state.
- [x] Confirm & Close uses a lightweight confirm modal; success ⇒ `reload()` and status "CLOSED".
- [x] Feedback form (1–5 star control keyboard-accessible + optional comment ≤1000) shown iff `actions.canSubmitFeedback`; after submit shows read-only rating; `409 FEEDBACK_ALREADY_SUBMITTED` handled gracefully.
- [x] Buttons disabled while pending; no double submit.
- [x] RTL tests with action fixtures for each state (RESOLVED / CLOSED / REOPENED / IN_PROGRESS) asserting which controls render.

## Files touched
`frontend/src/components/ticket/complainant/*`, `api/tickets.api.js`, `pages/shared/GrievanceDetailPage.jsx` (slot wiring).
