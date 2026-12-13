# BE-14 — API verification & hardening
**Side:** Backend · **Blocked by:** BE-00 … BE-13 (all `DONE`)

## Slice outcome
One automated end-to-end scenario proves the master checklist (`00` §4) against the API, and security/consistency gaps are closed. Backend is declared prototype-complete.

## Read before starting
`state.md` · `00` §2 & §4 · Addendum (all) · Spec `01` §1.3

## Tasks
1. `tests/e2e/checklist.e2e.test.js` scripted flow: seed ×2 → admin forced pw change → admin creates 4 role users → student creates `Academic/Exam` ticket → committee student sees masked identity & cannot resolve → faculty assigns, internal note (hidden from student), public reply, resolves → student feedback → admin exports audit CSV.
2. Security review pass: every route in `routes/v1` has an explicit auth/role guard (add a test that enumerates the Express router stack and fails on unguarded routes except `/health`, `/auth/login`); Helmet/CORS; error responses leak no stack; uploads not reachable statically.
3. Immutability proof test over all four immutable models.
4. Consistency sweep: grep that no code uses `fullName`, `canSubmitTickets`, old committee codes.
5. Write `backend/README.md` (setup, env, scripts, test commands, folder map) and generate `docs/api-examples.http` (one example per endpoint).

## Acceptance criteria
- [ ] E2E scenario green from an empty DB.
- [ ] Route-guard enumeration test passes.
- [ ] No forbidden identifiers (task 4) in source.
- [ ] `npm run lint && npm test` green; coverage report generated (target ≥ 80% on `modules/**` services — informational).
- [ ] README reproducible by a fresh clone (verified by following it literally).
- [ ] `state.md` Known Issues list updated with anything deferred.
