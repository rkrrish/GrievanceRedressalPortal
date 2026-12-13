# Ticket Index & Universal Rules

**Every agent: read `../state.md` first, then this file, then your ticket.** Do not start a ticket whose blockers are not `DONE` in `state.md`.

## Universal rules (apply to every ticket)
1. **Spec precedence:** `docs/00-review-and-decisions.md` (the Addendum) > `docs/specs/*`. DTO shapes, error codes, decisions `D-xx` are binding.
2. **Vertical slices:** a ticket delivers a working, tested, user-observable capability end-to-end *within its side* (backend **or** frontend — never both).
3. **Module boundaries:** backend code outside a module imports only `modules/<name>/index.js`. Add to a module's public interface only when a ticket says so; record every public-interface change in `state.md → Interface Registry`.
4. **Frontend tickets:** read the **Design Reference Guide** (`docs/specs/04-frontend-design-and-wireframes.md`) *before writing any JSX/CSS* — colors, typography, card/accent rules, wireframe for your page, UX laws (≤4 nav links, ≤4 KPI cards, ≤6 table columns, 44px targets, one subtitle). Use only tokens from `styles/tokens.css`. Backend contract = Addendum Part D.
5. **Tests are part of the ticket.** Backend: Jest+Supertest integration tests for each acceptance criterion (+ unit tests for pure logic). Frontend: Vitest+RTL for guards, role-adaptive rendering and error states. `npm run lint && npm test` must pass.
6. **Scope discipline:** do not implement anything owned by another ticket; if you need it, stub behind the module interface and note it in `state.md → Handoff Notes`. Do not refactor other tickets' code except where your ticket lists it under *Files touched*.
7. **Definition of Done (every ticket):** all acceptance criteria checked ✔ · lint+tests green · no TODOs left in code without a `state.md` entry · `state.md` updated (status, completion note, interface registry, deviations) · no spec conflict left unlogged.
8. **Claiming:** set status `IN_PROGRESS` + date + session label in `state.md` *before* coding; set `DONE` (or `BLOCKED` with reason) at the end.

## Ticket template
`Title · Side · Slice outcome · Blocked by · Read before starting · Scope (in/out) · Public interface / contract · Tasks · Acceptance criteria · Tests · Files touched · Handoff`

## Index
| ID | Title | Side | Blocked by |
|---|---|---|---|
| BE-00 | Backend scaffolding & walking skeleton | BE | — |
| BE-01 | Audit module & immutability plugin | BE | BE-00 |
| BE-02 | Identity & catalog data + idempotent seed | BE | BE-01 |
| BE-03 | Auth, session & profile | BE | BE-02 |
| BE-04 | Admin user management | BE | BE-03 |
| BE-05 | Catalog API & committee members | BE | BE-03 |
| BE-06 | Grievance submission & complainant views | BE | BE-03, BE-05 |
| BE-07 | Committee/admin visibility & identity masking | BE | BE-06 |
| BE-08 | Workflow engine: FSM, history, auto-close | BE | BE-07 |
| BE-09 | Assignment & priority | BE | BE-08 |
| BE-10 | Feedback | BE | BE-08 |
| BE-11 | Messages & internal-note isolation | BE | BE-08 |
| BE-12 | Attachments (upload / download) | BE | BE-08 |
| BE-13 | Admin audit-log query/export & stats | BE | BE-04, BE-06 |
| BE-14 | API verification & hardening | BE | BE-00…BE-13 |
| FE-00 | Frontend scaffolding & design system | FE | — |
| FE-01 | Auth UI, route guards & profile | FE | FE-00, BE-03 |
| FE-02 | Complainant dashboard & submit grievance | FE | FE-01, BE-06 |
| FE-03 | Committee dashboard | FE | FE-01, BE-07 |
| FE-04 | Grievance detail (read view + timeline) | FE | FE-01, BE-08 |
| FE-05 | Conversation thread | FE | FE-04, BE-11 |
| FE-06 | Complainant resolution actions | FE | FE-04, BE-08, BE-10 |
| FE-07 | Committee workflow actions | FE | FE-04, BE-05, BE-09 |
| FE-08 | Attachments UI | FE | FE-02, FE-04, BE-12 |
| FE-09 | Admin workspace shell + users | FE | FE-01, BE-04 |
| FE-10 | Admin categories panel | FE | FE-09, BE-05 |
| FE-11 | Admin audit logs & overview panels | FE | FE-09, BE-13 |
| FE-12 | Final UX audit & acceptance walkthrough | FE | all |
