# FE-12 — Final UX audit & acceptance walkthrough
**Side:** Frontend · **Blocked by:** FE-00 … FE-11 (all `DONE`), BE-14 `DONE`

## Slice outcome
The prototype is verified against the sign-off checklist in a real browser run (frontend + backend + seeded DB) and UX/design rules are audited page by page.

## Read before starting
`state.md` · `00` §4 (checklist) · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` (entire file) · Addendum D-26

## Tasks
1. Add Vitest "design rule" tests: nav ≤4 links for each role, KPI rows ≤4, tables ≤6 columns, 44px primary buttons, ≥16px spacing next to destructive buttons, one subtitle per page.
2. Manual walkthrough executing every line of the master checklist (`00` §4) in the browser; record result + date per line in `docs/ACCEPTANCE_REPORT.md` with any defects.
3. Fix defects that are pure frontend; log backend defects in `state.md → Known Issues` (do not patch backend here).
4. Accessibility pass: labels on fields, focus rings, modal focus trap, color contrast for tokens.
5. `frontend/README.md` finalized (run, env, build, folder map).

## Acceptance criteria
- [ ] All design-rule tests pass; lint/test/build green.
- [ ] `docs/ACCEPTANCE_REPORT.md` shows every checklist line ✔ (or has a linked Known Issue).
- [ ] Keyboard-only flow works for login, submit grievance, post message.
- [ ] No console errors/warnings during the walkthrough.
