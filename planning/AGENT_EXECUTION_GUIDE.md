# Agent Execution Guide — Resolve-with-0 Grievance Redressal Portal

*How to drive the 28-ticket build module-by-module with one or more coding agents.*
*Companion to `IMPLEMENTATION_PLAN.md`, `state.md`, `docs/00-review-and-decisions.md` (ADD), and `tickets/*`.*
*Version 1.0 · 2026-12-13*

---

## 0. What this project is (analysis in one page)

A **MERN prototype** of an institutional grievance portal with:

- **5 roles:** `STUDENT`, `FACULTY_STAFF`, `COMMITTEE_STUDENT`, `COMMITTEE_FACULTY`, `ADMIN`.
- **4 committees:** `COMM_ACAD`, `COMM_GEN`, `COMM_RAG`, `COMM_ACC` (schema codes — **not** the old `ACAD_EXAM` style).
- **A ticket lifecycle FSM** with immutable history, assignment, internal notes, attachments, feedback, lazy auto-close, and a signed-off audit trail.
- **Hard privacy rules:** committee students see masked complainant identity; internal notes never reach complainants; **ADMIN never reads ticket content**.
- **Two user-facing apps:** Express `/api/v1` backend and a Vite + React SPA.

It is delivered as **28 self-contained vertical slices** (15 backend `BE-*`, 13 frontend `FE-*`). Each ticket is on **one side only** (backend OR frontend, never both), has explicit blockers, acceptance criteria, and required tests.

**The specs are already reconciled.** `docs/00-review-and-decisions.md` (the **ADD**) is binding and overrides `docs/specs/*`. Most implementation contradictions (committee codes, `name` vs `fullName`, forced-password-change logout trap, audit privacy leak, immutability error mapping, no transactions) are resolved as decisions `D-01…D-27`. Agents must follow the ADD, and any *new* conflict goes to `state.md → §6 Open Questions`.

### Authoritative reading order for any agent
1. `planning/state.md` (ledger + guardrails) — always first.
2. `planning/tickets/README.md` (universal rules + Definition of Done).
3. `planning/docs/00-review-and-decisions.md` (ADD — precedence over specs).
4. The specific `tickets/<ID>-*.md`.
5. Every doc listed under that ticket's **"Read before starting"**. Frontend tickets **must** read `docs/specs/04-frontend-design-and-wireframes.md` (the Design Reference Guide).

---

## 1. Target repository layout

```
<repo-root>/
├─ planning/                 # this pack (source of truth; do not build app code here)
│  ├─ state.md  IMPLEMENTATION_PLAN.md  AGENT_EXECUTION_GUIDE.md
│  ├─ docs/ {00-review-and-decisions.md, specs/00…05, api-examples.http, ACCEPTANCE_REPORT.md}
│  └─ tickets/               # 28 tickets + README.md
├─ backend/                  # created by BE-00
│  └─ src/ config · constants · middlewares · shared · modules/{audit,users,auth,catalog,tickets,conversations,reporting} · routes/v1 · scripts
└─ frontend/                 # created by FE-00
   └─ src/ api · context · components/{layout,ui,ticket} · pages/{auth,complainant,committee,shared,admin,profile} · hooks · utils · constants · styles
```

> The app is built **beside** `planning/`, not inside it. `state.md` is the shared memory between sessions.

---

## 2. The build model: tickets, waves, gates

### 2.1 Golden rules for every agent session
1. **One ticket per session.** Never mix two tickets; never mix backend and frontend in one session.
2. **Claim before coding.** In `state.md §3`: set `IN_PROGRESS`, `Owner/Session`, `Started` date.
3. **Blockers must be `DONE`.** Read `state.md §3`. If any blocker is not `DONE`, stop and report — do not "work around" it.
4. **Read the ADD before the specs.** The ADD wins.
5. **Tests are part of the ticket.** Every acceptance criterion maps to ≥1 automated test; include the criterion ID in the test name (`BE-08 AC-4 …`).
6. **Never mark `DONE` with failing lint/tests.** No TODO left in code without a `state.md` entry.
7. **Scope discipline.** Implement only what the ticket says; if you need another ticket's capability, stub behind the module interface and note it in `state.md §8 Handoff`.
8. **Module boundary.** Backend code outside `modules/<m>/` imports only `modules/<m>/index.js`. This is ESLint-enforced in BE-00.

### 2.2 Dependency graph (authoritative)

```
BE-00 ─ BE-01 ─ BE-02 ─ BE-03 ─┬─ BE-04 ──────────────┐
                               ├─ BE-05 ─┐            │
                               │         └─ BE-06 ─ BE-07 ─ BE-08 ─┬─ BE-09
                               │                                   ├─ BE-10
                               │                                   ├─ BE-11
                               │                                   └─ BE-12
                               └──────────────── BE-13 (needs BE-04, BE-06) ─── BE-14 (all BE)

FE-00 ─ FE-01(needs BE-03) ─┬─ FE-02 (BE-06) ─┐
                            ├─ FE-03 (BE-07)  ├─ FE-08 (also FE-04, BE-12)
                            ├─ FE-04 (BE-08) ─┼─ FE-05 (BE-11) · FE-06 (BE-10) · FE-07 (BE-05, BE-09)
                            └─ FE-09 (BE-04) ─┬─ FE-10 (BE-05)
                                              └─ FE-11 (BE-13)            ── FE-12 (all)
```

### 2.3 Delivery waves (start sets)

| Wave | Startable tickets (parallel within wave) | Exit gate (all must be `DONE` + verified) |
|---|---|---|
| **0** | `BE-00` ‖ `FE-00` | API `/api/health` healthy; design-system gallery renders |
| **1** | `BE-01` → `BE-02` → `BE-03` (strict chain) | seed idempotent (×2); login/logout/change-password works |
| **2** | `BE-04` ‖ `BE-05` ‖ `FE-01` | admin creates users; catalog+members API; sign-in UI + role routing |
| **3** | `BE-06` → `BE-07` (chain) ; `FE-09` (after BE-04) ; `FE-02` (after BE-06) ; `FE-03` (after BE-07) | tickets create + queue; admin shell; complainant/committee dashboards |
| **4** | `BE-08` → { `BE-09` ‖ `BE-10` ‖ `BE-11` ‖ `BE-12` } ; `FE-04` (after BE-08) ; `FE-10` (after FE-09+BE-05) ; `BE-13` → `FE-11` (after BE-13) | full workflow API; detail page + admin categories/audit panels |
| **5** | `FE-05` ‖ `FE-06` ‖ `FE-07` ‖ `FE-08` | complete UI (thread, actions, attachments) |
| **6** | `BE-14` → `FE-12` | checklist signed off; acceptance report complete |

> Wave 0 can start immediately. Waves 1–4 also interleave: backend chain and frontend work that is already unblocked can run simultaneously (e.g. FE-00 finishing while BE-01 runs).

### 2.4 Module-by-module build narrative

| Phase | Tickets | What gets built (module) |
|---|---|---|
| **A. Foundation** | BE-00, FE-00 | Express skeleton + middleware chain + envelopes; Vite shell + design tokens + UI primitives |
| **B. Data & identity** | BE-01, BE-02, BE-03 | `audit` + immutability plugin; all 10 models + idempotent seed; `auth` |
| **C. Admin & catalog** | BE-04, BE-05 | `users` admin management; `catalog` (committees/categories/members) |
| **D. Ticket core** | BE-06, BE-07 | `tickets` create/list/detail/summary + DTOs; committee/admin visibility + masking |
| **E. Workflow** | BE-08 | FSM, history, auto-close, policy, `actions` block |
| **F. Feature fan-out** | BE-09…BE-12 | assignment & priority; feedback; `conversations` messages/internal notes; attachments |
| **G. Reporting** | BE-13 | admin audit query/export + stats |
| **H. Frontend pages** | FE-01…FE-11 | auth, dashboards, detail + slots, admin panels |
| **I. Hardening & sign-off** | BE-14, FE-12 | e2e checklist, security sweep, UX/design audit, acceptance report |

---

## 3. Reference guide: how to command agents

### 3.1 One-time repository bootstrap (human, once)

```bash
cd <repo-root>
git init
# planning/ already exists and is the source pack
mkdir -p backend frontend
# Idempotent — safe if already present
cat > .gitignore <<'EOF'
node_modules/
dist/
.env
uploads/
coverage/
*.log
.DS_Store
EOF
git add planning .gitignore
git commit -m "[INIT] Add planning pack and repo skeleton"
```

Then run **two** Wave-0 sessions in parallel: one for `BE-00`, one for `FE-00`.

---

### 3.2 Universal ticket-agent prompt (copy-paste; fill `<ID>`)

> **Prompt name:** `IMPLEMENT <ID>`

```
You are the implementation agent for ticket <ID> of the Resolve-with-0
Grievance Redressal Portal (MERN prototype).

Working dir: <repo-root>
Planning pack: planning/   (state.md is the shared ledger — the only cross-session memory)

MANDATORY START SEQUENCE — do not skip:
1. Read planning/state.md in full (all sections).
2. Read planning/tickets/README.md (universal rules + Definition of Done).
3. In planning/state.md §3, verify <ID> is TODO and EVERY blocker is DONE.
   If a blocker is not DONE, STOP and report which one.
4. Read planning/tickets/<ID>-*.md and EVERY document/decision it lists under
   "Read before starting". Frontend tickets: the Design Reference Guide
   (docs/specs/04-frontend-design-and-wireframes.md) is mandatory.
5. Claim the ticket: edit planning/state.md §3 — status IN_PROGRESS,
   Owner/Session=<your label>, Started=<today>. Commit prefix: [<ID>].

BINDING RULES:
- SPEC PRECEDENCE: planning/docs/00-review-and-decisions.md (the ADD) wins
  over planning/docs/specs/*. Follow decisions D-01…D-27. If you find a NEW
  conflict, append it to state.md §6 Open Questions and take the safest reading.
- One ticket = one side only (backend <XOR> frontend). Do not implement
  another ticket's scope. Stub missing dependencies behind the module interface.
- Backend: import other modules ONLY via modules/<m>/index.js. Controllers are
  thin; services never touch req/res. Throw AppError(code); never write
  res.status().json() outside shared/response.js or the error middleware.
- Contract: DTO fields, enums, error codes and audit actions exactly per
  ADD Part D. No fullName, no canSubmitTickets, no old committee codes.
- Tests are part of the ticket: ≥1 automated test per acceptance criterion;
  include the criterion ID in the test name. Do not leave TODOs.

DELIVERY:
- Implement, then run:
    backend : npm run lint && npm test
    frontend: npm run lint && npm test && npm run build
- Tick the acceptance checkboxes in the ticket file.
- Set state.md §3 status DONE; fill §4 Completion Notes; update §5 Interface
  Registry; add §7 Deviations / §8 Known Issues if needed; refresh §2 Ready
  Queue; append §9 Session Log.
- If you must stop: status BLOCKED + reason + exact resume steps in §8.

Do not touch files outside the ticket's "Files touched", except the one-line
wiring explicitly allowed (e.g. routes/v1/index.js, App.jsx route, a slot line).

FINAL REPORT: deliverable summary, files created/changed, commands run + results,
acceptance criteria status, interface-registry changes, anything deferred.
```

**When to use:** exactly once per ticket, in its own session/agent. Keep the session focused; don't let it "helpfully" do the next ticket.

---

### 3.3 Wave-orchestrator prompt (for a coordinating session/human)

> **Prompt name:** `LAUNCH WAVE <N>`

```
You are coordinating wave <N> of the Grievance Portal build.

1. Read planning/state.md §2–§3 and planning/IMPLEMENTATION_PLAN.md §5.
2. Compute the startable set: tickets whose status is TODO AND whose every
   blocker is DONE. It must match the wave table; if it does not, STOP and
   report the mismatch (do not invent dependencies).
3. For each startable ticket, spawn one independent implementation agent using
   the IMPLEMENT <ID> prompt. Respect the parallel groups below.
4. Do NOT spawn a ticket whose blockers are not DONE (e.g. BE-07 before BE-06).
5. When every ticket in the group reports DONE, run the wave exit gate
   (section 4) and only then move to the next wave.
```

Wave groups to launch:

| Wave | Launch these together | Launch after |
|---|---|---|
| 0 | `BE-00`, `FE-00` | — |
| 1 | `BE-01` | — |
| 1b | `BE-02` | BE-01 DONE |
| 1c | `BE-03` | BE-02 DONE |
| 2 | `BE-04`, `BE-05`, `FE-01` | BE-03 DONE |
| 3a | `BE-06` | BE-05 DONE |
| 3b | `BE-07`, `FE-09` | BE-06 DONE / BE-04 DONE |
| 3c | `FE-02`, `FE-03` | BE-06 / BE-07 DONE |
| 4a | `BE-08` | BE-07 DONE |
| 4b | `BE-09`, `BE-10`, `BE-11`, `BE-12`, `FE-04`, `FE-10` | BE-08 DONE / FE-09+BE-05 / FE-09 |
| 4c | `BE-13` | BE-04 + BE-06 DONE |
| 4d | `FE-11` | FE-09 + BE-13 DONE |
| 5 | `FE-05`, `FE-06`, `FE-07`, `FE-08` | FE-04 DONE (+ BE-10/11/12/09/05 as listed) |
| 6a | `BE-14` | all BE DONE |
| 6b | `FE-12` | all FE + BE-14 DONE |

---

### 3.4 Verifier prompt (run before accepting a ticket)

> **Prompt name:** `VERIFY <ID>`

```
You are an independent reviewer for ticket <ID>. Do not implement anything.

1. Read planning/state.md, planning/tickets/<ID>-*.md, the ADD, and the ticket's
   "Read before starting" docs.
2. Inspect the diff for [<ID>] (git log/diff).
3. Check, with evidence:
   - Every acceptance criterion has a passing automated test; criterion IDs appear
     in test names.
   - `npm run lint && npm test` (and `npm run build` for FE) pass.
   - DTO fields / enums / error codes / audit actions match ADD Part D exactly.
   - Module boundary respected (no imports of module internals).
   - No forbidden identifiers: fullName, canSubmitTickets, old committee codes.
   - No scope creep and no unlogged TODOs.
   - state.md §3/§4/§5 actually updated.
4. Report PASS/FAIL with file:line specifics. Only PASS unblocks the next wave.
```

---

### 3.5 Blocked / recovery prompt

> **Prompt name:** `RESUME <ID>`

```
You are resuming ticket <ID>, which is IN_PROGRESS/BLOCKED.

1. Read planning/state.md §3 and §8 Handoff Notes for <ID> first.
2. Read the ticket file and the docs it lists, then the git diff on branch
   ticket/<ID>.
3. Restate the exact next step and the blocker. If the blocker is a missing
   decision, log it in §6 Open Questions and proceed with the safest reading.
4. Continue implementation without redoing completed work. Re-run lint+tests
   before declaring DONE. Update state.md §4/§5/§9 as usual.
```

---

### 3.6 Shared-file conflicts — the rules

Agents touch a few common files. Keep merges trivial:

| Hot file | Rule |
|---|---|
| `planning/state.md` | Never overwrite others. Re-read latest, reapply **only your row** in §3, append in §4/§9, update §5 for your module. |
| `backend/src/routes/v1/index.js` | Add **one line** mounting your module router; keep both sides on conflict. |
| `frontend/src/App.jsx` | Add **one route line**; keep both on conflict. |
| `frontend/src/pages/shared/GrievanceDetailPage.jsx` | FE-05/06/07/08 only fill their named slot + one wiring line; keep both lines on conflict. |
| `frontend/src/pages/admin/adminPanels.js` | FE-10/FE-11 register their panel only; never edit the shell. |
| `package.json` | Prefer `npm install <pkg>` (adds own line); resolve lockfile conflicts by regenerating. |

**Git discipline:** one branch per ticket `ticket/<ID>`; commits prefixed `[<ID>]`; squash-merge only after the ticket is `DONE` in `state.md` and `VERIFY` passes.

---

## 4. Wave exit gates (what to check before advancing)

### Gate 0 — Foundation
- `cd backend && npm run dev` → `GET /api/health` returns `200 {success:true,data:{status:"ok",uptime}}` with `X-Request-Id`.
- Unknown route → `404 ROUTE_NOT_FOUND`; malformed JSON → `400 MALFORMED_JSON`; `VALIDATION_ERROR` includes `details[]`.
- ESLint module-boundary rule proven; `npm test` green with in-memory Mongo.
- `cd frontend && npm run dev` → `/__gallery` renders all primitives; no raw hex outside `tokens.css`; `lint/test/build` green.

### Gate 1 — Data & auth
- `npm run seed:init` twice → no duplicates; committees `COMM_*`; admin exists.
- Login returns `accessToken` + `AuthUser`; wrong password/unknown email both `401 AUTH_INVALID_CREDENTIALS`.
- `mustChangePassword` gate allows only `/auth/me`, `/auth/change-password`, `/auth/logout`.
- Wrong `currentPassword` → `400 AUTH_CURRENT_PASSWORD_INCORRECT` (not 401).

### Gate 2 — Admin & catalog
- Admin CRUD users with last-admin/self-deactivation protections; email immutable.
- `GET /committees/:id/members`; `GET /categories?includeInactive=true` honoured for ADMIN only.
- FE-01 sign-in, forced password change, route guards, profile.

### Gate 3 — Ticket core
- Create returns `GRV-<year>-NNNNN`; 20 concurrent creates never duplicate.
- Complainant list/detail scoped to own; `summary` zero-filled.
- Committee student sees masked identity; ADMIN list metadata-only; content endpoints `403`.

### Gate 4 — Workflow & features
- `POST /transitions` rejects `toStatus:ASSIGNED`; assignment is the only →ASSIGNED path.
- Reopen window/max enforced from env; auto-close is `SYSTEM` with nullable actor; audit `TICKET_AUTO_CLOSED`.
- Internal notes never returned to complainants; `isInternal` forced false for them.
- Attachments magic-byte validated, stored outside static, streamed authenticated.
- FE-04 slots present; FE-10/FE-11 panels registered.

### Gate 5 — Complete UI
- Conversation thread, complainant resolution actions, committee workflow actions, attachments UI all work on the same detail page.
- Server `actions` block drives all UI rules (no FSM duplicated in React).

### Gate 6 — Sign-off
- `BE-14` e2e checklist green from empty DB; route-guard enumeration; forbidden-identifier grep clean; README reproducible.
- `FE-12` design-rule tests + browser walkthrough; `docs/ACCEPTANCE_REPORT.md` every line ✔ or linked Known Issue.

---

## 5. Copy-paste ticket queue (sequence)

Execute in this exact order when serial; use the wave table for parallelism.

| # | Ticket | Side | Blocked by | Command |
|---|---|---|---|---|
| 1 | BE-00 | BE | — | `IMPLEMENT BE-00` |
| 2 | FE-00 | FE | — | `IMPLEMENT FE-00` |
| 3 | BE-01 | BE | BE-00 | `IMPLEMENT BE-01` |
| 4 | BE-02 | BE | BE-01 | `IMPLEMENT BE-02` |
| 5 | BE-03 | BE | BE-02 | `IMPLEMENT BE-03` |
| 6 | BE-04 | BE | BE-03 | `IMPLEMENT BE-04` |
| 7 | BE-05 | BE | BE-03 | `IMPLEMENT BE-05` |
| 8 | FE-01 | FE | FE-00, BE-03 | `IMPLEMENT FE-01` |
| 9 | BE-06 | BE | BE-03, BE-05 | `IMPLEMENT BE-06` |
| 10 | BE-07 | BE | BE-06 | `IMPLEMENT BE-07` |
| 11 | FE-02 | FE | FE-01, BE-06 | `IMPLEMENT FE-02` |
| 12 | FE-03 | FE | FE-01, BE-07 | `IMPLEMENT FE-03` |
| 13 | FE-09 | FE | FE-01, BE-04 | `IMPLEMENT FE-09` |
| 14 | BE-08 | BE | BE-07 | `IMPLEMENT BE-08` |
| 15 | BE-09 | BE | BE-08 | `IMPLEMENT BE-09` |
| 16 | BE-10 | BE | BE-08 | `IMPLEMENT BE-10` |
| 17 | BE-11 | BE | BE-08 | `IMPLEMENT BE-11` |
| 18 | BE-12 | BE | BE-08 | `IMPLEMENT BE-12` |
| 19 | BE-13 | BE | BE-04, BE-06 | `IMPLEMENT BE-13` |
| 20 | FE-04 | FE | FE-01, BE-08 | `IMPLEMENT FE-04` |
| 21 | FE-10 | FE | FE-09, BE-05 | `IMPLEMENT FE-10` |
| 22 | FE-11 | FE | FE-09, BE-13 | `IMPLEMENT FE-11` |
| 23 | FE-05 | FE | FE-04, BE-11 | `IMPLEMENT FE-05` |
| 24 | FE-06 | FE | FE-04, BE-08, BE-10 | `IMPLEMENT FE-06` |
| 25 | FE-07 | FE | FE-04, BE-05, BE-09 | `IMPLEMENT FE-07` |
| 26 | FE-08 | FE | FE-02, FE-04, BE-12 | `IMPLEMENT FE-08` |
| 27 | BE-14 | BE | BE-00…BE-13 | `IMPLEMENT BE-14` |
| 28 | FE-12 | FE | FE-00…FE-11, BE-14 | `IMPLEMENT FE-12` |

---

## 6. Non-negotiable guardrails (say these to every agent)

- **No** OAuth/SSO/OTP/email/SMS/demo data.
- **No** `fullName`, **no** `canSubmitTickets`, **no** old committee codes (`ACAD_EXAM`, `GENERAL`, `RAGGING`, `ACCOUNTS`).
- Complainant masking for `COMMITTEE_STUDENT` (`D-19`); internal notes never reach complainants (query-level filter).
- `TicketMessages`, `TicketStatusHistory`, `TicketAssignments`, `AuditLogs` are append-only (`D-08`); errors are `409 IMMUTABLE_RECORD`.
- `ADMIN` never reads ticket content (`D-12`); audit logs never store free text / password hashes (`D-18`).
- No transactions — use compare-and-set writes in the order **CAS ticket → append history/assignment/message → audit** (`D-09`).
- Env-driven windows: `REOPEN_WINDOW_DAYS`, `MAX_REOPENS_ALLOWED` (no hard-coded 7/2).
- Frontend: read the Design Reference Guide first; tokens only; ≤4 nav links; ≤4 KPI cards; ≤6 table columns; 44px primary buttons; axios only in `api/axiosClient.js`; UI rules come from server `actions`.
- One ticket = backend **or** frontend, never both.

### Product-owner defaults already chosen (do not stall on these)
- `D-12` ADMIN cannot read ticket text — **yes**.
- `D-13` COMMITTEE_STUDENT public replies/uploads only on assigned cases — **yes**.
- `D-15` complainants cannot lower category default priority — **yes**.
- `D-10` feature-module backend layout (instead of layer tree) — **yes**.
- `D-14.3` faculty cannot manually close; only complainant or auto-close — **yes**.

If the human later changes any of these, record it in `state.md §7 Deviations` first.

---

## 7. Practical operating checklist

**Before each wave**
- [ ] `state.md §3` refreshed; startable set matches the wave.
- [ ] One agent session per ticket, each given the `IMPLEMENT <ID>` prompt verbatim.
- [ ] Agent must echo the "Read before starting" docs it read before coding.

**After each ticket**
- [ ] Ticket acceptance boxes ticked; `state.md` row `DONE`, completion note, registry updated.
- [ ] `lint + test` (and `build` for FE) green.
- [ ] `VERIFY <ID>` returned PASS; branch `ticket/<ID>` squash-merged.
- [ ] `state.md §2 Ready Queue` recomputed.

**After each wave**
- [ ] Run the gate in section 4.
- [ ] Append a `§9 Session Log` line.
- [ ] Only then launch the next wave.

**Final**
- [ ] `BE-14` green (API checklist), then `FE-12` green (browser + design audit).
- [ ] `docs/ACCEPTANCE_REPORT.md` complete; `state.md §8 Known Issues` lists anything deferred.

---

## 8. Quick answers

- **Can I parallelise Wave 0?** Yes — BE-00 and FE-00 have no dependencies.
- **Can FE-01 start before BE-03?** No. It needs the real auth contract.
- **Can I skip `state.md` updates?** No. It is the only shared memory between sessions; a ticket is not `DONE` without it.
- **Which document wins on a conflict?** `docs/00-review-and-decisions.md` (the ADD). Then `docs/specs/*`. Progress facts come from `state.md`.
- **Where do new ambiguities go?** `state.md §6 Open Questions`, follow the safest reading, continue.
- **How many tickets per agent session?** One. Always one.
