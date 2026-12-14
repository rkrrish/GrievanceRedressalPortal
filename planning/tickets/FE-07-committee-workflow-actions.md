# FE-07 — Committee workflow actions
**Side:** Frontend · **Blocked by:** FE-04, BE-05, BE-09

## Slice outcome
Committee members move grievances through the workflow: assign (faculty), change priority (faculty), start work / request info (student+faculty), resolve (faculty, with resolution summary modal) — each shown only when the server's `actions` allow it.

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.1 (green `Resolve Grievance` button), §4.2 (progressive disclosure, Fitts's Law), **§4.4 Page 5** "Role-Adaptive Action Panel → COMMITTEE_*" · Addendum D-13, D-14, D.1 (`actions`, `CommitteeMember`) · Spec `03` §3.4, §3.5

## Scope
`components/ticket/committee/{CommitteeActions,AssignControl,PriorityControl,TransitionButtons,ResolveDialog,RequestInfoDialog}.jsx` in `ActionPanelSlot`; `api/tickets.api.js` (`assign`, `setPriority`); `api/catalog.api.js` (`committeeMembers`).

## Acceptance criteria
- [x] Controls rendered strictly from `actions`: Assign (select of `GET /committees/:id/members` + optional note + Assign button), Priority select, one button per `allowedTransitions` entry (labels: "Review", "Start Progress"/"Move to In Progress", "Request Info", "Resume", "Resolve Grievance", "Reopen"); **nothing** shown for COMMITTEE_STUDENT beyond Move to In Progress / Request Info.
- [x] Transitions with `requires:['reason']` open a modal (15–1000 chars); `requires:['resolutionSummary']` opens Resolve modal (20–3000 chars, counter); modals validate before sending.
- [x] `Resolve Grievance` green, ≥140×44, separated ≥16px from other controls.
- [x] After any action the page `reload()`s (status, timeline, actions refresh); errors `TICKET_INVALID_TRANSITION` (stale state), `ASSIGNEE_INVALID`, `RBAC_FORBIDDEN` show a clear inline alert and refresh actions.
- [x] Assign dropdown loads members lazily and shows name + designation (no emails).
- [x] RTL tests: action fixtures for COMMITTEE_FACULTY vs COMMITTEE_STUDENT × several statuses; modal validation; post-action reload.

## Files touched
`frontend/src/components/ticket/committee/*`, `api/*`, `pages/shared/GrievanceDetailPage.jsx` (slot wiring).
