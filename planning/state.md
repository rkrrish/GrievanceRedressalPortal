# state.md — Project Ledger (READ THIS FIRST)

> **Project:** Resolve-with-0 Grievance Redressal Portal (MERN prototype)
> **Ledger owner:** every agent/developer, every session. Keep this file accurate — it is the only memory shared between chat sessions.
> **Last updated:** 2026-12-14 · by: fe08-agent (FE-08 attachments UI)

---

## 0. Start-of-session protocol (do these in order)
1. Read **this file fully** (it is short on purpose).
2. Read `tickets/README.md` (universal rules + Definition of Done).
3. Pick a ticket from **§2 Ready Queue** (or the one assigned to you). A ticket is startable **only if every blocker is `DONE`** in §3.
4. Open the ticket file `tickets/<ID>-*.md` and read **every document it lists under "Read before starting"**. Frontend tickets must read the **Design Reference Guide** (`docs/specs/04-…`).
5. **Claim it:** edit §3 — set status `IN_PROGRESS`, `Owner/Session` label, date. Commit message prefix: `[<ID>]`.
6. Implement + test. If you hit a spec conflict or a missing decision → add a row to **§6 Open Questions**, follow the safest reading, continue.
7. **Finish:** tick acceptance criteria in the ticket, run `npm run lint && npm test`, set status `DONE`, fill **§4 Completion Notes**, update **§5 Interface Registry**, **§7 Deviations**, **§8 Known Issues** as needed, refresh §2 Ready Queue, append **§9 Session Log**.
8. If you stop midway: status stays `IN_PROGRESS`, write exact resume instructions in **§8 Handoff Notes**.

**Status values:** `TODO` · `IN_PROGRESS` · `BLOCKED` · `DONE`. Never delete rows; never mark `DONE` with failing tests.

---

## 1. Authoritative documents
| Alias | File | Role |
|---|---|---|
| **ADD** | `docs/00-review-and-decisions.md` | **Binding decisions D-01…D-27, DTO/API contract (Part D), error codes. Wins over all specs.** |
| 00 | `docs/specs/00-master-guide.md` | Guardrails, build order, sign-off checklist (§4) |
| 01 | `docs/specs/01-product-and-architecture.md` | Scope, roles, permissions, auth, storage, env |
| 02 | `docs/specs/02-database-schema.md` | Mongoose schemas, immutability |
| 03 | `docs/specs/03-api-workflows-and-validation.md` | Endpoints, FSM matrix, validation, error catalog |
| 04 | `docs/specs/04-frontend-design-and-wireframes.md` | **Design Reference Guide** (mandatory for every FE ticket) |
| 05 | `docs/specs/05-bootstrap-seed-guide.md` | Seed spec (with ADD corrections D-03/D-04/D-05) |
| PLAN | `IMPLEMENTATION_PLAN.md` | Architecture, module map, dependency graph, waves |

---

## 2. Ready Queue  *(recompute whenever a ticket becomes DONE)*
**Startable now:** `BE-14` (Wave 5 complete: FE-05, FE-06, FE-07, FE-08 DONE; FE-12 waits on BE-14).

Parallelism guide (after the listed tickets are DONE):
- after **BE-06** → `BE-13` (BE-04 already DONE), `FE-02` ✅ both unblocked
- after **BE-07** → `FE-03`
- after **BE-08** → `BE-09`, `BE-10`, `BE-11`, `BE-12`, `FE-04` in parallel
- after **FE-04** → `FE-05`, `FE-06`, `FE-07`, `FE-08` in parallel (each only edits its own slot component + a one-line slot wiring in `GrievanceDetailPage.jsx` — resolve trivial merge conflicts there by keeping both lines)
- after **FE-09** → `FE-10` (BE-05 already DONE), `FE-11` (also needs BE-13)

---

## 3. Ticket Ledger
| ID | Title | Blocked by | Status | Owner / Session | Started | Finished | Notes |
|---|---|---|---|---|---|---|---|
| BE-00 | Backend scaffolding & walking skeleton | — | DONE | be00-agent | 2026-12-13 | 2026-12-14 | Walking skeleton green; 8 suites / 23 tests + lint |
| BE-01 | Audit module & immutability plugin | BE-00 | DONE | be01-agent | 2026-12-14 | 2026-12-14 | Audit module + immutable plugin; 2 new suites / 15 tests + lint |
| BE-02 | Identity & catalog data + idempotent seed | BE-01 | DONE | be02-agent | 2026-12-14 | 2026-12-14 | Identity/catalog models + idempotent seed; 2 new suites / 12 tests + lint |
| BE-03 | Auth, session & profile | BE-02 | DONE | be03-agent | 2026-12-14 | 2026-12-14 | Auth module + RBAC/profile; 1 new suite / 11 tests, full suite 13/61 green |
| BE-04 | Admin user management | BE-03 | DONE | be04-agent | 2026-12-14 | 2026-12-14 | Admin-only user CRUD/search/reset; 1 new suite / 9 tests, full suite 14/70 green |
| BE-05 | Catalog API & committee members | BE-03 | DONE | be05-agent | 2026-12-14 | 2026-12-14 | Catalog routes + committee members; 1 new suite / 7 tests, full suite 14/68 green |
| BE-06 | Grievance submission & complainant views | BE-03, BE-05 | DONE | be06-agent | 2026-12-14 | 2026-12-14 | Tickets module + Ticket/Counter/TicketStatusHistory; 1 new suite / 9 tests, full suite 16/86 green |
| BE-07 | Committee/admin visibility & identity masking | BE-06 | DONE | be07-agent | 2026-12-14 | 2026-12-14 | Committee/ADMIN scopes + D-19 masking; 2 new suites / 13 tests, full suite 18/99 green |
| BE-08 | Workflow engine: FSM, history, auto-close | BE-07 | DONE | be08-agent | 2026-12-14 | 2026-12-14 | FSM+CAS transitions, history endpoint, lazy auto-close, detail actions; 1 new suite / 12 tests, full suite 19/111 green |
| BE-09 | Assignment & priority | BE-08 | DONE | be09-agent | 2026-12-14 | 2026-12-14 | Assignment (CAS + history) and priority endpoints, TicketAssignment immutable model, policy/actions; 1 new suite / 8 tests, full suite 20/119 green |
| BE-10 | Feedback | BE-08 | DONE | be10-agent | 2026-12-14 | 2026-12-14 | Owner-only once-per-ticket feedback endpoint (CAS on feedback.submittedAt), policy/actions, audit; 1 new suite / 7 tests, full suite 21/126 green |
| BE-11 | Messages & internal-note isolation | BE-08 | DONE | be11-agent | 2026-12-14 | 2026-12-14 | Conversations module + immutable TicketMessage; DB-level internal-note filter, role matrix, D-14.5 auto-resume, MESSAGE_POSTED audit; 1 new suite / 8 tests, full suite 22/134 green |
| BE-12 | Attachments (upload / download) | BE-08 | DONE | be12-agent | 2026-12-14 | 2026-12-14 | Conversations attachments slice: `Attachment` model, multer diskStorage + magic-byte validation, upload/download endpoints, detail `attachments[]`; 1 new suite / 8 tests, full suite 23/142 green |
| BE-13 | Admin audit-log query/export & stats | BE-04, BE-06 | DONE | be13-agent | 2026-12-14 | 2026-12-14 | Audit list/export (CSV+JSON, D-21) + `/admin/stats`; 2 new suites / 12 tests, full suite 25/154 green |
| BE-14 | API verification & hardening | BE-00…BE-13 | TODO | | | | |
| FE-00 | Frontend scaffolding & design system | — | DONE | deepseek-v4.1-flash | 2026-12-13 | 2026-12-13 | Vite+React shell, 12 primitives, gallery, axios client; 43 tests green |
| FE-01 | Auth UI, route guards & profile | FE-00, BE-03 | DONE | fe01-agent | 2026-12-14 | 2026-12-14 | Auth session, guards, profile; 19 suites / 73 tests + lint + build green |
| FE-02 | Complainant dashboard & submit grievance | FE-01, BE-06 | DONE | fe02-agent | 2026-12-14 | 2026-12-14 | Dashboard KPIs + Active/Resolved table + submit form; 2 new suites / 18 tests, full suite 23/106 + lint + build green |
| FE-03 | Committee dashboard | FE-01, BE-07 | DONE | fe03-agent | 2026-12-14 | 2026-12-14 | Committee queue + assigned route, KPI cards, server-side filters, masked complainant column; 15 new tests (22 suites / 103 total) + lint + build green |
| FE-04 | Grievance detail (read view + timeline) | FE-01, BE-08 | DONE | fe04-agent | 2026-12-14 | 2026-12-14 | 65/35 workspace + timeline + slots; 1 new suite / 17 tests, full suite 25/138 + lint + build green |
| FE-05 | Conversation thread | FE-04, BE-11 | DONE | fe05-agent | 2026-12-14 | 2026-12-14 | Ascending messages + CalloutBox internal notes + role-adaptive composer + Load earlier; 1 new suite / 9 tests, full suite 31/170 + lint + build green |
| FE-06 | Complainant resolution actions | FE-04, BE-08, BE-10 | DONE | fe06-agent | 2026-12-14 | 2026-12-14 | Confirm & Close, Reopen modal, keyboard-accessible 1–5 star feedback; 1 new suite / 6 tests, full suite 32/176 + lint + build green |
| FE-07 | Committee workflow actions | FE-04, BE-05, BE-09 | DONE | fe07-agent | 2026-12-14 | 2026-12-14 | Assign, priority, transition buttons + RequestInfo/Resolve modals driven by `actions`; 1 new suite / 4 tests, full suite 33/180 + lint + build green |
| FE-08 | Attachments UI | FE-02, FE-04, BE-12 | DONE | fe08-agent | 2026-12-14 | 2026-12-14 | `FileDropField`, `AttachmentList`, `AttachmentUploader`, two-step create + partial-failure flash, authenticated blob download; 1 new suite / 4 tests, full suite 34/184 + lint + build green |
| FE-09 | Admin workspace shell + users | FE-01, BE-04 | DONE | fe09-agent | 2026-12-14 | 2026-12-14 | Split-panel admin shell + panel registry + users CRUD dialogs; 2 new suites / 15 tests, full suite 21/88 + lint + build green |
| FE-10 | Admin categories panel | FE-09, BE-05 | DONE | fe10-agent | 2026-12-14 | 2026-12-14 | Active+inactive category table, create/edit dialog, activate/deactivate confirm; 1 new suite / 6 tests, full suite 26/144 + lint + build green |
| FE-11 | Admin audit logs & overview panels | FE-09, BE-13 | DONE | fe11-agent | 2026-12-14 | 2026-12-14 | Audit browser (filters, 6-col read-only table, details callout, authenticated CSV export) + 4-KPI overview with per-status/per-committee tables; 4 new suites / 17 tests, full suite 30/161 + lint + build green |
| FE-12 | Final UX audit & acceptance walkthrough | all FE, BE-14 | TODO | | | | |

*Planning artefacts (this pack) were produced on 2026-12-13: ADD, PLAN, state.md, 28 ticket files + tickets/README.md. FE-00 added the first application code under `frontend/`; BE-00 added the backend scaffold under `backend/`.*

---

## 4. Completion Notes  *(one block per finished ticket — newest last)*
<!-- Template:
### <ID> — <title> — DONE <date> — <session>
- What was built (1–3 lines):
- Files/dirs created:
- Commands to verify:
- Surprises / things the next agent must know:
-->
### FE-00 — Frontend scaffolding & design system — DONE 2026-12-13 — deepseek-v4.1-flash
- What was built: Vite + React JS app with the institutional shell (64px navy header, 44px role nav bar, 3-column dark footer, dotted canvas), complete design-token layer, 12 shared UI primitives, a dev-only `/__gallery` showcase, the tested axios client skeleton, role/nav constants and formatting utilities.
- Files/dirs created: `frontend/` — `package.json`, `vite.config.js`, `index.html`, `.eslintrc.cjs`, `.prettierrc`, `.env.example`, `README.md`, and `src/{api,components/layout,components/ui,constants,pages/dev,styles,tests,utils}`.
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` — all pass (11 test files, 43 tests; Vite build succeeds).
- Surprises / things the next agent must know: footer colour conflicted inside spec 04 (logged §6); `npm test` emits harmless React Router v6 future-flag warnings; nav is data-only (`NAV_BY_ROLE`) so FE-01 only needs to supply real `user`/`navItems`/`onLogout`; auth plugs into `setTokenProvider` + `setUnauthorizedHandler` in `api/axiosClient.js`.

### BE-00 — Backend scaffolding & walking skeleton — DONE 2026-12-14 — be00-agent
- What was built: Express 4/CommonJS app pipeline (`requestId → helmet → cors → global limiter → JSON → routers → notFound → error`), Zod validation wrapper, `AppError` hierarchy, spec 03 §3.1 success/error envelopes, env/db/logging/pagination helpers, all BE-00 constants (roles, statuses + empty FSM placeholder, full error catalogue + D.4, audit actions D.5), the ESLint module-boundary rule, and a Jest/Supertest + in-memory Mongo harness.
- Files/dirs created: `backend/{package.json,package-lock.json,.eslintrc.cjs,.prettierrc,.prettierignore,.env.example,jest.config.js}`, `backend/src/{app.js,server.js,config/{env,db}.js,constants/,middlewares/,shared/,routes/v1/index.js}`, `backend/tests/{setup-env.js,helpers/db.js,unit/,integration/}`; root `README.md`; updated root `.gitignore`.
- Folder tree:
  ```text
  backend/src/
    app.js  server.js
    config/{env.js, db.js}
    constants/{roles.js, ticketStatus.js, errorCodes.js, auditActions.js}
    middlewares/{requestId,validate,notFound,error,rateLimit}.js
    shared/{AppError,asyncHandler,response,pagination,logger}.js
    routes/v1/index.js
  backend/tests/{setup-env.js, helpers/db.js, unit/, integration/}
  ```
- Scripts available: `dev` (`node --watch src/server.js`), `start`, `lint`, `format`, `test` (`jest --runInBand`), `seed:init` (points at BE-02's future script).
- Test-helper API (`tests/helpers/db.js`): `startTestDb()`, `stopTestDb()`, `clearTestDb()`, `getTestDbUri()`; prefers system `/usr/bin/mongod`, otherwise downloads via mongodb-memory-server.
- Commands to verify: `cd backend && npm run lint && npm test` — 8 suites / 23 tests green. Manual boot also verified: `NODE_ENV=test PORT=5055 MONGO_URI=… JWT_SECRET=… node src/server.js` → `/api/health` 200 and unknown route 404 envelope.
- Surprises / next agent: `createApp({ extraRouter })` exists for tests only (test routes mount at `/api/v1/__test__`); `parsePagination` throws `ValidationError` on bad input; CORS accepts a comma-separated `CORS_ORIGIN`; optional `RATE_LIMIT_MAX`/`RATE_LIMIT_WINDOW_MS` overrides are recorded in §6 row 2.

### BE-01 — Audit module & immutability plugin — DONE 2026-12-14 — be01-agent
- What was built: A deep `audit` module (`record`, paginated `query`, capped `streamForExport`) backed by an append-only `AuditLog` model, plus the generic `enforceImmutability` Mongoose plugin (409 `IMMUTABLE_RECORD`). `record()` enforces the D.5 action catalogue, the spec-02 target-type enum, SYSTEM actor normalisation and the D-18 per-target redaction whitelist.
- Files/dirs created: `backend/src/shared/enforceImmutability.js`; `backend/src/modules/audit/{audit.model.js,audit.service.js,index.js}`; `backend/tests/integration/{audit.test.js,immutability.test.js}`. `shared/AppError.js` already exported `ImmutableRecordError` from BE-00, so it needed no change.
- Commands to verify: `cd backend && npm run lint && npm test` — 10 suites / 38 tests green (15 new tests).
- Surprises / things the next agent must know: unknown `action`/`targetType` are developer errors surfaced as `500 INTERNAL_SERVER_ERROR` (no dedicated API error code exists); `COMMITTEE`/`ATTACHMENT`/`AUTH` have an empty D-18 state whitelist, so their `beforeState`/`afterState` are persisted as `null`; `query()` accepts `action, actorId, actorRole, targetType, targetId, from, to` plus `{page,limit,skip}` (limit capped at 50); `streamForExport()` hard-caps at 10,000 rows. `AUTH_LOGIN_FAILED` writes are best-effort per D-18; all other audit failures propagate.

### BE-02 — Identity & catalog data + idempotent seed — DONE 2026-12-14 — be02-agent
- What was built: Canonical `User`, `Committee` and `Category` models (D-03/D-04/D-07), a shared bcrypt-12 password helper, minimal `users`/`catalog` module interfaces, and the idempotent `npm run seed:init` script (4 committees, 4 categories, 1 ADMIN + `USER_CREATED` audit row).
- Files/dirs created: `backend/src/shared/password.js`; `backend/src/modules/users/{user.model,user.service,index}.js`; `backend/src/modules/catalog/{committee.model,category.model,catalog.service,index}.js`; `backend/src/scripts/seedInit.js`; `backend/tests/integration/{seed,identity-models}.test.js`; updated `backend/package.json` (+`bcryptjs`), `backend/package-lock.json`, `backend/.env.example` (ADMIN_* sample values).
- Commands to verify: `cd backend && npm run lint && npm test` — 12 suites / 50 tests green (2 new suites / 12 new tests).
- Surprises / next agent must know: `runSeed()` reuses an already-open Mongoose connection (test harness) and only connects/disconnects when `readyState === 0`; CLI exits 0/1 via a `require.main === module` wrapper. `users.createUser()` accepts a plain `password`, enforces the policy and hashes it; `findByEmail`/`findById` expose `{includePassword:true}` because `passwordHash` is `select:false`. `catalog` exports seed-facing `upsertCommittee`/`upsertCategory`; BE-05 should add its router/resolve helpers alongside, not replace them.

### BE-03 — Auth, session & profile — DONE 2026-12-14 — be03-agent
- What was built: Deep `auth` module (login → HS256 access token `{sub,role,tokenVersion}`, forced-password change, logout/revocation, me), `authenticate` middleware implementing the full D-16 order, `requireRole`, a 10/15-min login limiter, the users-module `PATCH /users/me` profile slice, and the `AUTH_LOGIN_SUCCESS`/`AUTH_LOGIN_FAILED`/`AUTH_PASSWORD_CHANGED`/`AUTH_LOGOUT` plus `USER_UPDATED` audit events.
- Files/dirs created: `backend/src/modules/auth/{auth.token,auth.service,auth.schemas,auth.controller,auth.routes,index}.js`; `backend/src/middlewares/{auth,rbac}.js`; `backend/src/modules/users/{user.dto,user.schemas,user.controller,user.routes}.js`; updated `users/{user.service,index}.js`, `routes/v1/index.js`, `package.json`/`package-lock.json` (+`jsonwebtoken@^9`); `backend/tests/helpers/auth.js`; `backend/tests/integration/auth.test.js`.
- Commands to verify: `cd backend && npm run lint && npm test` — 13 suites / 61 tests green (1 new suite / 11 new tests).
- Surprises / things the next agent must know: `middlewares/auth.js` resolves `modules/auth` and `modules/users` lazily inside `authenticate` to avoid a router/load-time cycle; `req.user` is the fresh DB doc (no `passwordHash`), so role/committee changes apply immediately. The login limiter is a module-level instance (10/15 min/IP) — tests reset it with `loginLimiter.resetKey(...)` (exported from `auth.routes.js`, not the public module index). `users.setPassword(id, password, { mustChangePassword, bumpTokenVersion })` is ready for BE-04 reset-password; `users.recordLogin` was added beyond the ticket list so AC-1 can update `lastLoginAt` without auth importing the model. `auth/index.js` also exports `verifyAccessToken` for the middleware's public boundary.

### BE-04 — Admin user management — DONE 2026-12-14 — be04-agent
- What was built: ADMIN-only user management on the users module — paginated list/search (`q` on name/email, `role`, `committeeId`, `isActive`), create with forced password change, edit (email immutable), deactivate/reactivate, and temporary-password reset. D-17 guards (self-deactivation, last active admin), committee-assignment revalidation, and the `USER_CREATED`/`USER_UPDATED`/`USER_DEACTIVATED`/`USER_REACTIVATED`/`USER_PASSWORD_RESET` audit events (D-18 whitelisted state only).
- Files/dirs created: `backend/tests/integration/admin-users.test.js`. Changed: `backend/src/modules/users/{user.service,user.controller,user.routes,user.schemas,user.dto,index}.js`; `backend/src/routes/v1/index.js` (mounts `users.adminRouter` at `/admin`).
- Commands to verify: `cd backend && npm run lint && npm test` — lint clean, 14 suites / 70 tests green (9 new).
- Surprises / things the next agent must know: committee existence is checked through the catalog public interface with a lazy `require` inside the service, so the `catalog → users` dependency added by BE-05 cannot create a load-time cycle. The admin router lives in the users module and is mounted at `/admin` by `routes/v1/index.js`. Guard order for a self-targeted deactivation is `USER_SELF_DEACTIVATION_FORBIDDEN` before the last-admin check.

### BE-05 — Catalog API & committee members — DONE 2026-12-14 — be05-agent
- What was built: Authenticated catalog API — `GET /committees`, `GET /categories[?includeInactive=true]` (ADMIN-only honoured), `POST /categories`, `PATCH /categories/:categoryId` and `GET /committees/:committeeId/members`; category create/update audit (`CATEGORY_CREATED`/`CATEGORY_UPDATED`, D-18 redacted); committee-scoped, active-only member list for the assignment dropdown; and the ticket-facing `resolveCategoryForTicket` / `getCommitteeRefs` helpers.
- Files/dirs created: `backend/src/modules/catalog/{catalog.dto,catalog.schemas,catalog.controller,catalog.routes}.js`; updated `backend/src/modules/catalog/{catalog.service,index}.js`; updated `backend/src/modules/users/{user.dto,user.service,index}.js` (adds `listCommitteeMembers`, `toCommitteeMember`); updated `backend/src/routes/v1/index.js`; added `backend/tests/integration/catalog.test.js`.
- Commands to verify: `cd backend && npm run lint && npm test` — 14 suites / 68 tests green (catalog adds 1 suite / 7 tests).
- Surprises / things the next agent must know: the catalog router is mounted at the API v1 root (`router.use(catalog.router)`) because its public paths are `/committees` and `/categories`. `POST /categories` returns `201`. An unknown-but-valid `committeeId` is `400 VALIDATION_ERROR` (details `committeeId`), while unknown category/committee ids on reads/patches are `404 RESOURCE_NOT_FOUND`. `getCommitteeRefs(ids)` returns a `Map<string, {id,code,name}>` and silently skips malformed/unknown ids. Category deactivation has no cascade (tickets keep their `categoryId`).

### FE-01 — Auth UI, route guards & profile — DONE 2026-12-14 — fe01-agent
- What was built: session-based auth (sessionStorage access token + cached AuthUser, re-validated with `GET /auth/me` on reload), axios Bearer injection plus 401 session-clear and `403 AUTH_PASSWORD_CHANGE_REQUIRED` handling, declarative route guards with return-to, D-26 role nav (disabled while a password change is pending), Login / Change Password / Profile pages, and clearly marked `Coming in FE-xx` stubs for every later route.
- Files/dirs created: `frontend/src/api/auth.api.js`, `frontend/src/context/AuthContext.jsx`, `frontend/src/components/layout/{ProtectedRoute,AuthLayout}.jsx` (+ CSS modules), `frontend/src/pages/auth/{LoginPage,ChangePasswordPage}.jsx` (+ CSS modules), `frontend/src/pages/profile/{ProfilePage.jsx,ProfilePage.module.css}`, `frontend/src/utils/passwordPolicy.js`, 8 new test suites. Edited `frontend/src/{App.jsx,main.jsx,api/axiosClient.js}`, `frontend/src/components/layout/{AppLayout.jsx,InstitutionalHeader.jsx,InstitutionalHeader.module.css}`, `frontend/README.md`.
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` → lint clean, 19 suites / 73 tests green, Vite production build succeeds.
- Surprises / things the next agent must know: `ProtectedRoute` owns all redirects (unauth → `/login` with `state.from`; forced change → `/change-password`; wrong role → `roleHome`), so the axios handlers only mutate session state. Login honours the guard's return-to path first and falls back to the D-26 role home. During a forced change the role nav stays visible but inert (`aria-disabled="true"`) and Logout remains usable (D-16 gate exemption). Every later route in `App.jsx` is a `ComingSoon` stub to be replaced by FE-02…FE-11.

### BE-06 — Grievance submission & complainant views — DONE 2026-12-14 — be06-agent
- What was built: The `tickets` module — `POST /tickets` (atomic `GRV-<UTC year>-NNNNN` from the `Counter` collection, status `OPEN`, committee derived from the category, D-15 priority), complainant-scoped `GET /tickets` (active/resolved scope, status/priority/category filters, `lastActivityAt` desc, pagination), `GET /tickets/:id` via the `ticket.access` gate, `GET /tickets/summary` (zero-filled own counts + `unassigned`), the initial `TicketStatusHistory` row, `TICKET_CREATED` audit (D-18-redacted), DTO builders, and the no-op `autoCloseExpired` hook.
- Files/dirs created: `backend/src/modules/tickets/{counter.model,ticket.model,ticketStatusHistory.model,ticket.dto,ticket.access,ticket.autoClose,ticket.service,ticket.schemas,ticket.controller,ticket.routes,index}.js`; `backend/tests/helpers/tickets.js`; `backend/tests/integration/tickets.test.js`. Changed: `backend/src/routes/v1/index.js` (mounts `tickets.router`).
- Commands to verify: `cd backend && npm run lint && npm test` — lint clean, 16 suites / 86 tests green (1 new suite / 9 tests).
- Surprises / things the next agent must know: BE-06 deliberately rejects every non-complainant read with `403 RBAC_FORBIDDEN`; BE-07 must extend `ticket.access.js` (`buildScopeFilter` + `loadTicketForUser`) before committee/admin list/detail work. `ticket.service` calls `autoClose.autoCloseExpired(...)` through the module object (not a destructured binding) so BE-08 can fill the stub and tests can spy on it. `createTicketAs(user, overrides)` in `tests/helpers/tickets.js` returns a populated ticket document and is the fixture for BE-07+.

### BE-07 — Committee/admin visibility & identity masking — DONE 2026-12-14 — be07-agent
- What was built: Role-scoped ticket reads in the `tickets` module — committee members list/detail/summary across their `committeeIds` (with `committeeId` narrowing rejected with `403` outside scope), ADMIN metadata-only list plus `403` on detail/summary, `assignedToMe=true`, and the central `actor.dto.js` (`toActor`/`maskActor`) applying D-19 masking (no user id or contact fields) for `COMMITTEE_STUDENT` on complainant, assignee and resolution actors. `COMMITTEE_FACULTY` gets the full complainant profile; the list batch-loads profiles via the new `users.findPublicProfiles(ids)`.
- Files/dirs created: `backend/src/modules/tickets/actor.dto.js`; `backend/tests/integration/ticket-visibility.test.js`; `backend/tests/unit/actor-dto.test.js`. Changed: `backend/src/modules/tickets/{ticket.access,ticket.service,ticket.dto,ticket.controller,ticket.schemas,index}.js`; `backend/src/modules/users/{user.service,index}.js`.
- Commands to verify: `cd backend && npm run lint && npm test` — lint clean, 18 suites / 99 tests green (2 new suites / 13 tests).
- Surprises / things the next agent must know: `loadTicketForUser` now allows committee members in scope and still rejects ADMIN with `403` (existing ticket) / `404` (unknown id). `buildScopeFilter` returns `{}` for ADMIN **only** for the metadata list; `summary()` rejects ADMIN before using it. `assignedToMe` is parsed to a boolean by the list schema and ignored for non-committee roles. The controller (not the service) chooses `toAdminTicketListItem` vs the viewer-aware `toTicketListItem`/`toTicketDetail`. `toActor`/`maskActor` moved to `actor.dto.js` and are re-exported through `tickets/index.js` for BE-08/BE-11 history and message actors.

### FE-09 — Admin workspace shell + users — DONE 2026-12-14 — fe09-agent
- What was built: Split navy-left / white-right `/admin` workspace driven by a panel registry, plus the full user-management panel (debounced search, role/status filters, paginated 6-column table) with create/edit, deactivate/reactivate and reset-password dialogs mirroring D-17 (committee list required for committee roles and cleared/disabled otherwise, email read-only on edit, inline lockout errors).
- Files/dirs created: `frontend/src/api/admin.api.js`; `frontend/src/pages/admin/{AdminWorkspace.jsx,AdminWorkspace.module.css,adminPanels.js,AdminPanelStub.jsx,UserFormDialog.jsx,ResetPasswordDialog.jsx,UserStatusDialog.jsx,AdminDialogs.module.css}`; `frontend/src/pages/admin/panels/{UsersPanel.jsx,UsersPanel.module.css}`; `frontend/src/tests/{adminWorkspace.test.jsx,adminUsersPanel.test.jsx}`. Edited `frontend/src/App.jsx` and `frontend/src/tests/appRoutes.test.jsx` (the FE-09 coming-soon assertion was replaced by the real shell).
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` → lint clean, 21 suites / 88 tests green, Vite production build succeeds.
- Surprises / things the next agent must know: `adminPanels.js` is a `.js` registry of `{path,label,element}` using `createElement` (no JSX in `.js`); FE-10/FE-11 replace their own stub entries there and never edit `AdminWorkspace.jsx`. `api/admin.api.js` also exports `listCommittees` (the catalog `GET /committees`) because the users table and committee multi-select need it inside FE-09's file scope; FE-10 may move it to `api/catalog.api.js`. The users table requests `limit=10`. Row actions are compact text buttons (Page 6 wireframe); the deactivate control carries the global `destructive-spacing` (16px).

### FE-02 — Complainant dashboard & submit grievance — DONE 2026-12-14 — fe02-agent
- What was built: The complainant dashboard (`/dashboard`) with four KPI cards driven by `GET /tickets/summary` and an Active | Resolved segmented filter over the paginated own-ticket table (6 columns, View link, pagination, empty/loading/error+retry states), plus the new-grievance form (`/tickets/new`) with category-driven priority defaults, D-15 Ragging → URGENT lock, live counters, client validation mirroring 03 §3.5, server `details[]` → field errors, single-flight submit, and success navigation carrying a flash banner.
- Files/dirs created: `frontend/src/api/{tickets.api.js,catalog.api.js}`; `frontend/src/hooks/usePaginatedQuery.js`; `frontend/src/pages/complainant/{ComplainantDashboard.jsx,ComplainantDashboard.module.css,NewGrievancePage.jsx,NewGrievancePage.module.css}`; `frontend/src/tests/{complainantDashboard.test.jsx,newGrievancePage.test.jsx}`. Edited `frontend/src/App.jsx` (route wiring only: the two FE-02 `ComingSoon` stubs) and `frontend/src/tests/appRoutes.test.jsx` (mocked `api/tickets.api` and replaced the now-stale "Coming in FE-02." assertion).
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` → lint clean, 23 suites / 106 tests green, Vite production build succeeds.
- Surprises / things the next agent must know: the success banner is passed as `location.state.flash = { variant: 'success', message: 'Grievance GRV-… submitted successfully.' }` because `/tickets/:ticketId` is still FE-04's stub; FE-04 must render that flash. `usePaginatedQuery(queryFn, params)` resets to page 1 when `params` change and ignores stale responses, so FE-03/FE-04 can reuse it. The priority select disables every option below the category default (not just for Ragging) to mirror D-15's silent raise; Ragging (committee `COMM_RAG`) always preselects URGENT.

### FE-03 — Committee dashboard — DONE 2026-12-14 — fe03-agent
- What was built: The committee queue at `/committee` and `/committee/assigned` (one `CommitteeDashboard` component; the route presets `assignedToMe`), with a committee-scoped title and switcher (only for members of >1 committee), the 4 KPI cards from `GET /tickets/summary`, server-side Status/Priority filters plus the All Cases | My Cases segment, and a 6-column paginated table whose complainant cell reads only `name` + `designation` (D-19).
- Files/dirs created: `frontend/src/pages/committee/{CommitteeDashboard.jsx,CommitteeDashboard.module.css}`, `frontend/src/api/catalog.api.js`, `frontend/src/api/tickets.api.js`, `frontend/src/tests/committeeDashboard.test.jsx`. Edited `frontend/src/App.jsx` (only the two FE-03 routes).
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` → lint clean, 22 suites / 103 tests green (15 new), Vite build succeeds.
- Surprises / things the next agent must know: `api/tickets.api.js` is shared with FE-02 (`listTickets`, `getTicketSummary` added here) and `api/catalog.api.js` with FE-10 (`listCommittees`); keep both sides when merging. `admin.api.js` still has its own `listCommittees` (FE-09) for now. Urgent priority is signalled by crimson text in the Priority cell because the shared `DataTable` has no row-class hook.

### BE-08 — Workflow engine: FSM, history, auto-close — DONE 2026-12-14 — be08-agent
- What was built: Full ticket FSM as data (`constants/ticketStatus.js`, D-14 edits), pure `ticket.policy.js` (D.3: view/message/upload/assign/priority/feedback/allowedTransitions/evaluateTransition/reopen window+max from env), CAS `ticket.fsm.js` (compare-and-set status update, immutable history row, audit; system path for auto-close), real lazy `ticket.autoClose` (RESOLVED→CLOSED, max 50/call, idempotent, SYSTEM actor, `TICKET_AUTO_CLOSED`), `POST /tickets/:id/transitions` + `GET /tickets/:id/history` (ascending, paginated, D-19 actor masking, ADMIN 403), and server-computed `actions` block on `TicketDetail`.
- Files/dirs created: `backend/src/modules/tickets/{ticket.policy.js,ticket.fsm.js}`; `backend/tests/integration/ticket-workflow.test.js`. Changed: `backend/src/constants/ticketStatus.js`; `backend/src/modules/tickets/{ticket.autoClose.js,ticket.service.js,ticket.controller.js,ticket.routes.js,ticket.schemas.js,ticket.dto.js,index.js}`; `backend/src/config/env.js` (see deviation); `backend/tests/integration/tickets.test.js` (updated BE-06 action-placeholder assertions to match BE-08 contract).
- Commands to verify: `cd backend && npm run lint && npm test` — lint clean, 19 suites / 111 tests green (workflow suite adds 12 tests).
- Surprises / things the next agent must know: `toTicketDetail` now always includes `actions` (computed from policy; requires `viewer`). Auto-close runs on detail/list/summary and can mutate a RESOLVED ticket to CLOSED on read; tests that force RESOLVED state must keep `resolvedAt` within the reopen window or re-force before asserting. ASSIGNED is assignment-only (never via `/transitions`, D-14.1). `getPolicy()` exports `{canPostMessage,canUpload,allowedTransitions}` for BE-11/12; `policy` module is also exported for BE-09/10/11 extensions. Auto-close uses `auditAction='TICKET_AUTO_CLOSED'` while user transitions use `TICKET_STATUS_CHANGED`. `ticket.fsm.transitionSystem(...)` is available for internal system transitions (not HTTP-exposed).

### BE-09 — Assignment & priority — DONE 2026-12-14 — be09-agent
- What was built: `POST /tickets/:ticketId/assignments` (COMMITTEE_FACULTY of the ticket's committee; assignee validated as an active committee member of that committee; D-14.1 status handling with CAS, status-history row only when moving to ASSIGNED, append-only `TicketAssignment`, `TICKET_ASSIGNED` audit, `lastActivityAt` bump) and `PATCH /tickets/:ticketId/priority` (enum-validated, no-op without duplicate audit, `TICKET_PRIORITY_CHANGED` before/after, `409 TICKET_CLOSED` on CLOSED). `ticket.policy` now implements `canAssign`/`canChangePriority`, so the detail `actions` block reflects them, and `GET …/history` merges STATUS_CHANGE + ASSIGNMENT entries chronologically with D-19 actor masking.
- Files/dirs created: `backend/src/modules/tickets/ticketAssignment.model.js` (immutable plugin per D-08); `backend/tests/integration/ticket-assignment.test.js`. Changed: `backend/src/modules/tickets/{ticket.policy.js,ticket.schemas.js,ticket.service.js,ticket.dto.js,ticket.controller.js,ticket.routes.js,index.js}`.
- Commands to verify: `cd backend && npm run lint && npm test` — lint clean, 20 suites / 119 tests green (assignment suite adds 8 tests).
- Surprises / things the next agent must know: assignment uses a direct CAS `findOneAndUpdate({_id,status})` rather than `fsm.applyTransition` because the D-14.1 operation writes one `TICKET_ASSIGNED` audit (not a status-change audit) and must also write the assignment row; the `ASSIGNMENT`-via FSM edge is still validated through `policy.evaluateTransition`. History pagination reads up to `skip+limit` rows from each collection, merges and slices, so `meta.total` counts both collections. `canAssign` is false in RESOLVED (API rejects it) while `canChangePriority` stays true there (only CLOSED is blocked). Assigned/priority endpoints do the role check after the access gate, so unknown ids stay 404 and out-of-scope ids stay 403.

### BE-10 — Feedback — DONE 2026-12-14 — be10-agent
- What was built: `POST /tickets/:ticketId/feedback` (`{rating 1–5 integer, comment? ≤1000}`) for the owning complainant on a `RESOLVED`/`CLOSED` ticket. The write is a CAS `findOneAndUpdate` filtered on `requesterId`, `status ∈ {RESOLVED,CLOSED}` and `feedback.submittedAt: null`, so a second or concurrent submission always loses with `409 FEEDBACK_ALREADY_SUBMITTED`; non-owner/committee/ADMIN get `403 RBAC_FORBIDDEN`; any other status gets `400 VALIDATION_ERROR` with the exact spec message. It records `TICKET_FEEDBACK_SUBMITTED` (metadata `{rating}` only), bumps `lastActivityAt`, and `policy.canSubmitFeedback` now drives `actions.canSubmitFeedback`.
- Files/dirs created: `backend/tests/integration/ticket-feedback.test.js`. Changed: `backend/src/modules/tickets/{ticket.policy.js,ticket.schemas.js,ticket.service.js,ticket.routes.js}` (per BE-10's file scope).
- Commands to verify: `cd backend && npm run lint && npm test` — lint clean, 21 suites / 126 tests green (feedback suite adds 7 tests).
- Surprises / things the next agent must know: BE-10's file scope lists the routes file but not the controller, so the thin feedback handler lives inline in `ticket.routes.js` and calls `ticket.service.submitFeedback` directly; `submitFeedback` is deliberately not re-exported from `tickets/index.js` (no other module consumes it yet). Feedback is not a status change, so it appends no `TicketStatusHistory` row and does not appear in `/history`. Reopen/re-resolve never clears `feedback` (D-14.7), so `canSubmitFeedback` stays false forever after the first submission.

### BE-11 — Messages & internal-note isolation — DONE 2026-12-14 — be11-agent
- What was built: The `conversations` module's messages slice — an append-only `TicketMessage` collection (spec 02 §2.2.6, `enforceImmutability`), `GET|POST /tickets/:ticketId/messages` (ascending, paginated, D-19 actor masking), the D-13/D-20 role matrix (complainant public-only, committee-student internal-always/public-only-as-assignee, faculty both), a query-level `isInternal:false` filter for complainants, D-14.5 auto-resume of `WAITING_FOR_INFORMATION` on a complainant public reply, and `MESSAGE_POSTED` audit with ids/flags only.
- Files/dirs created: `backend/src/modules/conversations/{ticketMessage.model,conversation.dto,conversation.service,conversation.schemas,conversation.controller,conversation.routes,index}.js`; `backend/tests/integration/ticket-messages.test.js`. Changed: `backend/src/modules/tickets/ticket.policy.js` (adds `evaluateMessage`/`shouldAutoResume` to `getPolicy()`), `backend/src/routes/v1/index.js` (mounts `conversations.router`).
- Commands to verify: `cd backend && npm run lint && npm test` — lint clean, 22 suites / 134 tests green (1 new suite / 8 tests).
- Surprises / things the next agent must know: complainants get the DB filter, committee roles see everything; `isComplainant` is computed from the stored `senderId` vs the ticket requester and survives masking. Auto-resume runs after the message insert and reuses `tickets.transition`, so it writes a normal `TICKET_STATUS_CHANGED` history row + audit as the complainant; a lost CAS race is logged and the response reports the freshest status rather than failing (the message is already stored). `lastActivityAt` is bumped by saving the loaded ticket document (single-field `$set`) because BE-11's file scope excludes `ticket.service.js`; if a later ticket adds a tickets `touch` helper, switch to it. The POST response is `{ message, ticketStatus }` with `201`.

### BE-12 — Attachments (upload / download) — DONE 2026-12-14 — be12-agent
- What was built: The `conversations` attachments slice — an `Attachment` metadata model (spec 02 §2.2.9, not immutable per D-08), multer diskStorage to `UPLOAD_DIR/<YYYY>/<MM>/<uuid>.<ext>` with the extension derived from the claimed MIME type, post-write magic-byte validation (`fileSignature.js`, no `file-type`), `POST /tickets/:ticketId/attachments` (1–3 files, `files` field, optional `isInternal`) and `GET /attachments/:attachmentId` (auth + ticket access, internal-note isolation, streamed with `Content-Disposition: attachment` + `nosniff`). Ticket detail now embeds a visibility-filtered `attachments[]` through `conversations.listVisibleAttachments`.
- Files/dirs created: `backend/src/modules/conversations/{attachment.model,fileSignature,upload.middleware}.js`; `backend/tests/integration/ticket-attachments.test.js`. Changed: `backend/src/modules/conversations/{conversation.service,conversation.dto,conversation.schemas,conversation.controller,conversation.routes,index}.js`; `backend/src/modules/tickets/ticket.service.js` (`getById` embeds the list via a lazy conversations require); `backend/src/modules/tickets/ticket.dto.js` (one line: map the embedded list instead of hard-coded `[]`).
- Commands to verify: `cd backend && npm run lint && npm test` — lint clean, 23 suites / 142 tests green (1 new suite / 8 tests, one per acceptance criterion).
- Surprises / things the next agent must know: the ticket's file scope listed only `ticket.service.js`, but the detail DTO had to stop hard-coding `attachments: []` for the embedded list to reach the response (one-line change in `ticket.dto.js`). `getById` now returns a plain object (`toObject()` + `attachments`) rather than a Mongoose document; only the detail controller consumes it. Multer's 4th-file error is `LIMIT_UNEXPECTED_FILE` (not `LIMIT_FILE_COUNT`), so `upload.middleware` maps it to `413 FILE_SIZE_EXCEEDED`. Every failure path (limit, MIME filter, magic mismatch, permission, DB, audit) removes the request's files; the root `.gitignore` already covered `uploads/`, so it was not changed. `storagePath` stays `select:false` and download re-checks that it resolves inside `UPLOAD_DIR`.

### FE-04 — Grievance detail (read view + timeline) — DONE 2026-12-14 — fe04-agent
- What was built: Role-adaptive grievance workspace at `/tickets/:ticketId` with the 65/35 layout (details + conversation slot on the left; metadata + action slot + activity timeline on the right), role-home back link, FE-02 flash banner, conditional resolution callout, D-19-aware complainant block, activity timeline with IST times and the SYSTEM actor, loading skeleton, ADMIN/403/404 states, and three documented extension slots (`ConversationSlot`, `ActionPanelSlot`, `AttachmentsSlot`) with stable `{ticket, reload}` props.
- Files/dirs created: `frontend/src/pages/shared/GrievanceDetailPage.jsx` + `.module.css`; `frontend/src/components/ticket/{CaseHeader,CaseDetailsCard,ResolutionCallout,CaseMetaPanel,ActivityTimeline}.jsx` + `ticket.module.css`; `frontend/src/hooks/useTicket.js`; `frontend/src/tests/grievanceDetailPage.test.jsx`. Edited `frontend/src/api/tickets.api.js` (adds `history`) and `frontend/src/App.jsx` (route wiring; removed the FE-04 `ComingSoon` stub).
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` → lint clean, 25 suites / 138 tests green (17 new), Vite production build succeeds.
- Surprises / things the next agent must know: `useTicket(ticketId)` returns `{ticket, history, historyMeta, loading, error, historyError, reload, loadMoreHistory, loadingMoreHistory}`; `reload()` refetches detail + history page 1 and replaces (never merges) the ticket, so a stale response cannot win. The slots are empty `div[data-slot]` containers in `GrievanceDetailPage.jsx` taking `{ticket, reload}`; FE-05/06/07/08 should replace only their own slot body. `CaseDetailsCard` also takes `role` so complainant contact fields render only for COMMITTEE_FACULTY (defense in depth over D-19). The timeline fetches 50 entries per page with a "Load more activity" control (history is ascending).

### FE-10 — Admin categories panel — DONE 2026-12-14 — fe10-agent
- What was built: The ADMIN Categories panel in the FE-09 workspace: a 6-column table of active **and** inactive categories (inactive rows muted + "Inactive" label, truncated description), a create/edit dialog (name, committee select, default priority, description; committee locked on edit because BE-05's PATCH does not accept it), `CATEGORY_DUPLICATE` mapped onto the name field, and an activate/deactivate confirmation modal that updates the row immediately. Committees stay seed-managed (D-12) — there is deliberately no committee create/edit UI.
- Files/dirs created: `frontend/src/pages/admin/panels/CategoriesPanel.jsx` + `.module.css`, `frontend/src/pages/admin/panels/CategoryFormDialog.jsx`, `frontend/src/tests/adminCategoriesPanel.test.jsx`. Changed: `frontend/src/pages/admin/adminPanels.js` (replaced the FE-10 stub), `frontend/src/api/admin.api.js` (adds `createCategory`/`updateCategory`; `listCommittees` now re-exported from `api/catalog.api.js`), `frontend/src/tests/adminWorkspace.test.jsx` (the FE-10 stub assertion replaced by the real panel; catalog API mocked).
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` → lint clean, 26 suites / 144 tests green (6 new), Vite production build succeeds.
- Surprises / things the next agent must know: the panel reads categories with `categories({ includeInactive: true, limit: 50 })` (D-25 cap; >50 categories would need the pagination bar) and committees via `catalogApi.listCommittees()`. `admin.api.js` still exposes `listCommittees` for FE-09's UsersPanel/UserFormDialog but it is now a re-export of the catalog implementation, not a duplicate. Mutations update local state from the returned `Category` DTO (no refetch), so the table reflects changes immediately.

### BE-13 — Admin audit-log query/export & stats — DONE 2026-12-14 — be13-agent
- What was built: ADMIN-only `/admin/audit-logs` (filterable `action` CSV, `actorId`, `targetType`, inclusive `from`/`to`, paginated newest-first with the D.1 `AuditLog` DTO and a populated `actor:{id,name,role}`), `/admin/audit-logs/export?format=csv|json` (same filters, 10,000-row cap, `X-Export-Truncated: true` only when capped, D-21 CSV with BOM/RFC-4180/formula prefix and `audit-logs-<YYYYMMDD-HHmm>` filename), and `/admin/stats` (`AdminStats`: zero-filled `byStatus`/`byPriority`, per-committee counts with code/name, users active/inactive/zero-filled `byRole`). No write routes exist (404 for PUT/PATCH/DELETE).
- Files/dirs created: `backend/src/modules/audit/{audit.dto,audit.csv,audit.schemas,audit.controller,audit.routes}.js`; `backend/src/modules/reporting/{reporting.service,reporting.controller,reporting.routes,index}.js`; `backend/tests/unit/audit-export.test.js`; `backend/tests/integration/admin-audit-stats.test.js`. Changed: `backend/src/modules/audit/{audit.service,index}.js` (query/stream options + `exportLogs`), `backend/src/modules/reporting/index.js`, `backend/src/modules/tickets/{ticket.service,index}.js` (`countsForStats`), `backend/src/modules/users/{user.service,index}.js` (`countsForStats`), `backend/src/routes/v1/index.js` (mounts `audit.adminRouter` and `reporting.router` at `/admin`).
- Commands to verify: `cd backend && npm run lint && npm test` — lint clean, 25 suites / 154 tests green (2 new suites / 12 new tests).
- Surprises / things the next agent must know: JSON export is the raw `AuditLog[]` file body (no success envelope) because D-21 describes it as a download; CSV is BOM-prefixed with CRLF and a header row. `users.byRole` counts every account (active + inactive) since active/inactive are separate fields. The 10,000 cap/truncation is covered at service level with an injected `cap` (inserting 10,001 rows for an HTTP test was not worth the runtime); the truncation header is only set when the filter matches more rows than were streamed. Audit `actor` population uses Mongoose `populate` on the existing `ref:'User'` (no audit→users code dependency, D-10).

### FE-11 — Admin audit logs & overview panels — DONE 2026-12-14 — fe11-agent
- What was built: The ADMIN audit browser (`/admin/audit-logs`): Action Type dropdown from the D.5 catalogue, Start/End date filters, a read-only 6-column table (Timestamp, Actor, Role, Action, Target, Details), pagination, a Details `CalloutBox` with before/after/metadata JSON, and an authenticated CSV export with the server filename + truncation notice. The Overview panel (`/admin/overview`): exactly four KPI cards (Total Grievances, Open / In-Progress, Resolved / Closed, Active Users) plus per-status and per-committee aggregate tables from `GET /admin/stats` (no ticket content, D-12).
- Files/dirs created: `frontend/src/pages/admin/panels/{AuditLogsPanel.jsx,AuditLogsPanel.module.css,OverviewPanel.jsx,OverviewPanel.module.css}`, `frontend/src/utils/downloadBlob.js`, `frontend/src/constants/auditActions.js`; tests `frontend/src/tests/{adminAuditLogsPanel,adminOverviewPanel}.test.jsx`, `frontend/src/tests/{adminAuditApi,downloadBlob}.test.js`.
- Files changed: `frontend/src/api/admin.api.js` (`auditLogs`, `exportAuditLogs`, `stats`), `frontend/src/pages/admin/adminPanels.js` (replaced the FE-11 overview/audit-logs stubs), `frontend/src/tests/{adminWorkspace,appRoutes}.test.jsx` (stub assertions replaced; admin API mocked).
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` — lint clean, 30 suites / 161 tests green, Vite build succeeds.
- Surprises / things the next agent must know: date inputs are interpreted as IST calendar days and sent as UTC ISO bounds (`from` = day start, `to` = day end), so an End Date includes the whole day; the export truncation flag is read from the `X-Export-Truncated` response header; the Details expansion renders one entry in a callout below the table because `DataTable` has no expandable-row contract.

### FE-05 — Conversation thread — DONE 2026-12-14 — fe05-agent
- What was built: Ticket conversation thread (`ConversationThread`) and role-adaptive composer (`MessageComposer`) mounted in `GrievanceDetailPage`'s `ConversationSlot`. Renders ascending messages with sender name, designation, role label, IST timestamp, `isComplainant` marker, and `CalloutBox` ("Internal Note — Committee Only") for internal notes; supports "Load earlier" pagination, 1–4000 counter, `actions`-driven Public/Internal radio (defaulting to Internal when `canPostPublicReply` is false, hidden when neither allowed), `409 TICKET_CLOSED` read-only notice, inline field errors, and automatic `reload()` on status change (D-14.5 auto-resume).
- Files created/changed: Created `frontend/src/components/ticket/{ConversationThread.jsx,MessageComposer.jsx}`, `frontend/src/tests/conversationThread.test.jsx`. Edited `frontend/src/api/tickets.api.js` (`messages`, `postMessage`), `frontend/src/components/ticket/ticket.module.css`, `frontend/src/pages/shared/GrievanceDetailPage.jsx` (`ConversationSlot` wiring).
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` — lint clean, 31 suites / 170 tests green (9 new), Vite production build succeeds.
- Surprises / things the next agent must know: When `totalPages > 1`, `ConversationThread` fetches the last page first so "Load earlier" prepends older pages; `mergeMessages` deduplicates by `id`. `ConversationThread` handles `undefined` API responses defensively so existing `GrievanceDetailPage` tests that do not mock `ticketsApi.messages` continue passing.

### FE-06 — Complainant resolution actions — DONE 2026-12-14 — fe06-agent
- What was built: `ComplainantActions`, `ReopenDialog`, and `FeedbackForm` under `frontend/src/components/ticket/complainant/`, wired into `GrievanceDetailPage`'s `ActionPanelSlot` for complainant roles, plus `transition` and `feedback` in `api/tickets.api.js`. Driven purely by `ticket.actions` (`allowedTransitions` for `CLOSED`/`REOPENED` with `destructive-spacing` separation, `canSubmitFeedback` for 1–5 keyboard-accessible star rating + optional comment).
- Files created/changed: Created `frontend/src/components/ticket/complainant/{ComplainantActions.jsx,ReopenDialog.jsx,FeedbackForm.jsx,complainant.module.css}`, `frontend/src/tests/complainantActions.test.jsx`. Edited `frontend/src/api/tickets.api.js`, `frontend/src/pages/shared/GrievanceDetailPage.jsx`.
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` — lint clean, 32 suites / 176 tests green (6 new), Vite build succeeds.
- Surprises / things the next agent must know: `getApiError(err)` in `axiosClient.js` returns `{code, message, details}` without HTTP `status`, so `409` handlers (`TICKET_REOPEN_POLICY_VIOLATION`, `FEEDBACK_ALREADY_SUBMITTED`) match on `parsed.code`. `<FeedbackForm key={ticket.id} ... />` resets local submitted state if the ticket prop changes.

### FE-07 — Committee workflow actions — DONE 2026-12-14 — fe07-agent
- What was built: `CommitteeActions`, `AssignControl`, `PriorityControl`, `TransitionButtons`, `RequestInfoDialog`, and `ResolveDialog` under `frontend/src/components/ticket/committee/`, wired into `GrievanceDetailPage`'s `ActionPanelSlot` for `COMMITTEE_ROLES`, plus `assign` / `setPriority` in `api/tickets.api.js` and `committeeMembers` in `api/catalog.api.js`. Strictly driven by `ticket.actions`.
- Files created/changed: Created `frontend/src/components/ticket/committee/{CommitteeActions.jsx,AssignControl.jsx,PriorityControl.jsx,TransitionButtons.jsx,RequestInfoDialog.jsx,ResolveDialog.jsx,committee.module.css}`, `frontend/src/tests/committeeActions.test.jsx`. Edited `frontend/src/api/{tickets.api.js,catalog.api.js}`, `frontend/src/pages/shared/GrievanceDetailPage.jsx`.
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` — lint clean, 33 suites / 180 tests green (4 new), Vite build succeeds.
- Surprises / things the next agent must know: `AssignControl` only fetches `GET /committees/:committeeId/members` when mounted (i.e. when `actions.canAssign` is true), so `COMMITTEE_STUDENT` never triggers that request. Stale-state/permission errors (`TICKET_INVALID_TRANSITION`, `ASSIGNEE_INVALID`, `RBAC_FORBIDDEN`) display an inline alert and call `reload()`.

### FE-08 — Attachments UI — DONE 2026-12-14 — fe08-agent
- What was built: `FileDropField`, `AttachmentList`, and `AttachmentUploader` under `frontend/src/components/ticket/`, wired into `GrievanceDetailPage`'s `AttachmentsSlot` and `NewGrievancePage` (D-20 two-step create with partial-failure navigation), plus `uploadAttachments` and `downloadAttachment` (authenticated blob + `Content-Disposition` filename) in `api/tickets.api.js`.
- Files created/changed: Created `frontend/src/components/ticket/{FileDropField.jsx,AttachmentList.jsx,AttachmentUploader.jsx}`, `frontend/src/tests/attachmentsUi.test.jsx`. Edited `frontend/src/api/tickets.api.js`, `frontend/src/components/ticket/ticket.module.css`, `frontend/src/pages/complainant/NewGrievancePage.jsx`, `frontend/src/pages/shared/GrievanceDetailPage.jsx`.
- Commands to verify: `cd frontend && npm run lint && npm test && npm run build` — lint clean, 34 suites / 184 tests green (4 new), Vite build succeeds.
- Surprises / things the next agent must know: `AttachmentList` falls back to HTTP status 403/404 messages when a `responseType: 'blob'` request rejects without a parsed JSON `error` envelope. `AttachmentUploader` shows the `"Internal (committee only)"` checkbox only for `COMMITTEE_ROLES` when `actions.canPostInternalNote !== false`.

---

## 5. Interface Registry  *(public surfaces as actually built — update on every change)*
### Backend module interfaces (`modules/<m>/index.js`)
| Module | Exports | Added by | Consumed by |
|---|---|---|---|
| audit | `record({actor,actorRole,action,targetType,targetId,before,after,metadata,req})→Promise<void>`, `query(filters,{page,limit,skip},{populateActor?})→{items,total}` (newest first), `streamForExport(filters,cap=10000,{populateActor?})→AsyncGenerator`, `exportLogs(filters,{format?,cap?,now?})→{body,filename,contentType,truncated,rowCount}` (D-21), `adminRouter` (ADMIN-only: `GET /admin/audit-logs`, `GET /admin/audit-logs/export`) | BE-01/13 | all (record), admin audit routes |
| users | `normalizeEmail(email)`, `findById(id,{includePassword?})`, `findByEmail(email,{includePassword?})`, `findFirstAdmin()`, `createUser({name,email,password,role,designation,department?,institutionalId?,phone?,committeeIds?,isActive?,mustChangePassword?,tokenVersion?})` (asserts policy, bcrypt-12), `updateSelf(id,{phone?,department?})`, `recordLogin(id,at?)`, `bumpTokenVersion(id)`, `setPassword(id,password,{mustChangePassword?,bumpTokenVersion?})`, `listCommitteeMembers(committeeId)→Promise<CommitteeMember[]>` (active `COMMITTEE_STUDENT\|COMMITTEE_FACULTY` in that committee; DTO has no email), `findPublicProfiles(ids)→Promise<Map<id,{id,name,designation,role,email,phone,department,institutionalId}>>` (BE-07 batch lookup; never returns `passwordHash`), `countsForStats()→Promise<{active,inactive,byRole}>` (BE-13 aggregate; `byRole` zero-filled over `ROLE_VALUES`), `toAuthUser(user)`, `toAdminUser(user)`, `toCommitteeMember(user)`, `router` (`PATCH /me`), `adminRouter` (ADMIN-only: `GET/POST /admin/users`, `PATCH /admin/users/:userId`, `POST /admin/users/:userId/reset-password`) | BE-02/03/04/05/07/13 | seed, auth, catalog (members), tickets (public profiles), reporting (stats), admin routes; BE-09 assignment validation |
| catalog | `COMMITTEE_CODES`, `findCommitteeByCode`, `listCommittees(filter?)`, `findCategoryByName`, `listCategories(filter?)`, `upsertCommittee({code,name,description?,isActive?})`, `upsertCategory({name,description?,committeeId,defaultPriority?,isActive?})`, `router` (`GET /committees`, `GET /committees/:committeeId/members`, `GET /categories`, `POST /categories`, `PATCH /categories/:categoryId`), `resolveCategoryForTicket(categoryId)→{category,committee}` (throws `CATEGORY_INACTIVE`/`RESOURCE_NOT_FOUND`), `getCommitteeRefs(ids)→Map<string,{id,code,name}>` | BE-02/05 | seed; tickets (BE-06+); FE-02/FE-07/FE-10 |
| auth | `router` (`POST /login`, `POST /change-password`, `POST /logout`, `GET /me`), `authenticate`, `requireRole`, `verifyAccessToken(token)` | BE-03 | all protected routes; FE-01 |
| tickets | `router` (`POST /tickets`, `GET /tickets`, `GET /tickets/summary`, `GET /tickets/:ticketId`, `POST /tickets/:ticketId/assignments`, `PATCH /tickets/:ticketId/priority`, `POST /tickets/:ticketId/transitions`, `GET /tickets/:ticketId/history`, `POST /tickets/:ticketId/feedback`), `create(...)`, `list(...)`, `getById(user,ticketId)→detail plain object` (embeds the visibility-filtered `attachments[]` from conversations, BE-12), `summary(...)`, `countsForStats()→Promise<{total,byStatus,byPriority,byCommittee:[{committeeId,count}]}>` (zero-filled status/priority, BE-13), `assign(user,ticketId,{assignedToId,note?},{requestId?})→populated ticket` (CAS + D-14.1 status + assignment row + audit), `setPriority(user,ticketId,{priority})→populated ticket` (no-op skips audit; CLOSED 409), `transition(user,ticketId,{toStatus,reason?,resolutionSummary?},{requestId?})→populated ticket` (CAS FSM + history + audit), `getHistory(user,ticketId,{skip,limit})→{items,total,viewerRole}` (merged ascending STATUS_CHANGE + ASSIGNMENT entries), `getPolicy()→{canPostMessage,canUpload,allowedTransitions,canAssign,canChangePriority,canSubmitFeedback,evaluateMessage,shouldAutoResume}`, `autoCloseExpired(filter,{now?,requestId?})→Promise<number>` (lazy RESOLVED→CLOSED, max 50/call, SYSTEM), `loadTicketForUser(...)`, DTO/policy exports: `maskActor`, `toActor`, `toComplainant`, `toAdminTicketListItem`, `toTicketListItem`, `toTicketDetail(ticket,{viewer,viewerRole})` (includes server-computed `actions` and embedded `attachments`), `toStatusHistoryEntry`, `toAssignmentHistoryEntry`, `toHistoryEntry`, `policy` | BE-06/07/08/09/10/13 | routes; BE-11/BE-12, reporting (stats), FE-02/04/05/06/07 |
| conversations | `router` (`GET/POST /tickets/:ticketId/messages`, `POST /tickets/:ticketId/attachments`, `GET /attachments/:attachmentId`), `postMessage(user,ticketId,{body,isInternal?},{requestId?})→{message,ticketStatus,requesterId}`, `listMessages(user,ticketId,{skip,limit})→{items,total,requesterId}`, `uploadAttachments(user,ticketId,files,{isInternal?},{requestId?})→Attachment[]` (1–3 files, magic-byte checked, files deleted on any failure), `openForDownload(user,attachmentId,{requestId?})→{attachment,filePath}` (auth + ticket access + internal-note isolation), `listVisibleAttachments(user,ticket)→Attachment[]` (complainant DB filter) | BE-11/12 | routes; FE-05/FE-08 (planned); tickets.getById (listVisibleAttachments only) |
| reporting | `router` (ADMIN-only: `GET /admin/stats`), `getAdminStats()→Promise<AdminStats>` (`tickets:{total,byStatus,byPriority,byCommittee:[{committeeId,code,name,count}]}`, `users:{active,inactive,byRole}`) | BE-13 | routes; FE-11 |
### Shared helpers / test helpers
*Added by BE-00 — all under `backend/src/` unless noted.*

**Errors (`shared/AppError.js`)** — `AppError(httpStatus, code, message?, details?)` or shorthand `AppError(code)`; subclasses `ValidationError(message?, details?)`, `UnauthorizedError(code?, message?)`, `ForbiddenError(code?, message?)`, `NotFoundError(message?, code?)`, `ImmutableRecordError(message?)`, `RateLimitError(message?)`; exposed fields `httpStatus`/`status`, `code`, `details`, `isOperational`.

**HTTP (`shared/`)** — `asyncHandler(fn)`; `ok(res, data, meta?, status=200)`, `paginated(res, items, {page,limit,total})`, `paginationMeta({page,limit,total})`, `noContent(res)`; `parsePagination(query)` → `{page,limit,skip}` (throws `400 VALIDATION_ERROR`); `logger.{debug,info,warn,error}(message, meta?)`.

**Middleware (`middlewares/`)** — `requestId` (sets `req.id`, `res.locals.requestId`, `X-Request-Id`); `validate({body?,query?,params?})` → `400 VALIDATION_ERROR` with `details:[{field,message}]`; `notFound` → `404 ROUTE_NOT_FOUND`; `error` maps AppError/Zod/Multer/Mongoose/Cast/11000/unknown and always includes `requestId`; `rateLimit.buildLimiter({windowMs,max})` plus `globalLimiter` (429 `RATE_LIMIT_EXCEEDED`); `auth.authenticate` (D-16 order, attaches fresh `req.user`, gate-exempts `/auth/me|change-password|logout`) and `rbac.requireRole(...roles)` (403 `RBAC_FORBIDDEN`).

**Config / constants** — `config/env.js` exports the validated frozen env incl. `CORS_ORIGINS`; `config/db.js` exports `connectDb(uri?, options?)`, `disconnectDb()`, `connectionState()`; constants `ROLES/ROLE_VALUES/COMMITTEE_ROLES/COMPLAINANT_ROLES`, `TICKET_STATUSES/TICKET_STATUS_VALUES/TICKET_TRANSITIONS (empty placeholder)/TICKET_PRIORITIES`, `ERROR_CODES/getErrorDefinition`, `AUDIT_ACTIONS/AUDIT_ACTION_VALUES`.

**Immutability (`shared/enforceImmutability.js`, BE-01)** — `enforceImmutability(schema, {message?})` attaches pre-hooks that reject query `updateOne/updateMany/findOneAndUpdate/findOneAndReplace/replaceOne/deleteOne/deleteMany/findOneAndDelete`, document `save()` when existing, document `updateOne/deleteOne`, and non-insert `bulkWrite` with 409 `IMMUTABLE_RECORD`. `create/insertMany/insert-only bulkWrite` still work. Attach with `schema.plugin(enforceImmutability)` to every append-only model.

**Password (`shared/password.js`, BE-02)** — `BCRYPT_ROUNDS` (12), `PASSWORD_POLICY_REGEX`, `PASSWORD_POLICY_MESSAGE`, `assertPasswordPolicy(password)` (throws 400 `VALIDATION_ERROR`), `hashPassword(password, rounds=12)`, `comparePassword(password, passwordHash) → Promise<boolean>`.

**Seed (`src/scripts/seedInit.js`, BE-02)** — `runSeed(env?) → Promise<{committees,categories,adminCreated}>` exported for tests; CLI (`npm run seed:init`) wraps it with `require.main === module` and exits 0/1. Reuses an open Mongoose connection; validates only `MONGO_URI`/`ADMIN_EMAIL`/`ADMIN_INITIAL_PASSWORD` (policy-checked) plus optional `ADMIN_FULL_NAME`.

**Test helpers (`backend/tests/`)** — `helpers/db.js`: `startTestDb`, `stopTestDb`, `clearTestDb`, `getTestDbUri`; `helpers/auth.js`: `DEFAULT_PASSWORD`, `createTestUser(overrides)`, `loginAs(role?, overrides?, app?) → {user,password,token,authHeader,loginResponse}`; `helpers/tickets.js` (BE-06): `createTicketAs(user, overrides) → populated ticket`, `DEFAULT_SUBJECT`, `DEFAULT_DESCRIPTION`; `setup-env.js` supplies deterministic test env; `createApp({ extraRouter })` from `src/app.js` mounts dummy test routes at `/api/v1/__test__`.

### Frontend shared surfaces
*Added by FE-00 — all under `frontend/src/`. Props in `{…}`; `?` = optional.*

**Design tokens (`styles/tokens.css`)** — every colour/type size/measurement is a CSS variable. Hex values exist **only** in this file (guarded by `tests/designTokens.test.js`). `global.css` provides reset, serif headings / sans body, dotted canvas and `.destructive-spacing`.

**UI primitives (`components/ui/`, props-only, no API calls)**
| Primitive | Props |
|---|---|
| `AccentCard` | `{variant?: 'default'\|'urgent', title?, children, className?, ...rest}` |
| `SegmentedSwitch` | `{options: [{value,label}], value, onChange, ariaLabel?, className?}` |
| `CalloutBox` | `{title?, children, className?, ...rest}` |
| `PaginationBar` | `{page, totalPages, onChange, className?}` |
| `Button` | `{variant?: 'primary'\|'secondary'\|'danger'\|'success', type?, className?, disabled?, children, ...rest}`; add global `destructive-spacing` for 16px separation |
| `FormField` | `{id, label, hint?, error?, required?, children, className?}` |
| `StatusText` | `{status, className?}` |
| `KpiCard` | `{label, value, tone?: 'default'\|'urgent'\|'success', className?}` |
| `KpiCardRow` | `{items?: [{key,label,value,tone?}], children?, className?}`; dev warning when >4 |
| `DataTable` | `{columns: [{key,header,render?,className?}], rows, rowKey?, emptyMessage?, caption?, className?}`; dev warning when >6 columns |
| `InlineAlert` | `{variant?: 'info'\|'success'\|'error', title?, children, className?}` |
| `Modal` | `{open, title, onClose?, children, footer?}` |
| `Spinner` | `{label?, size?, className?}` |

**Layout (`components/layout/`)**
| Component | Props / contract |
|---|---|
| `InstitutionalHeader` | `{user?: {name, role?}, navItems?: [{key,label,to}], onLogout?}`; username links to `/profile`; renders no auth logic |
| `InstitutionalFooter` | none (3-column static frame) |
| `AppLayout` | `{user?, navItems?, onLogout?, children?}`; falls back to router `<Outlet/>` |

**API (`api/axiosClient.js`)** — the only file importing `axios`. Exports `default axiosClient`, `API_BASE_URL` (from `VITE_API_BASE_URL`, default `/api/v1`), `setTokenProvider(fn)`, `setUnauthorizedHandler(fn)`, `unwrapData(response)`, `unwrapList(response)`, `getApiError(error)`.

**Constants / utils** — `constants/roles.js` (`ROLES`, `ROLE_LABELS`, `COMMITTEE_ROLES`, `COMPLAINANT_ROLES`); `constants/statuses.js` (`TICKET_STATUSES`, `STATUS_LABELS`, `PRIORITIES`, `PRIORITY_LABELS`); `constants/nav.js` (`NAV_BY_ROLE`, `navItemsForRole(role)` — D-26 paths); `utils/formatDate.js` (`formatDate`, `formatDateOnly`, IST); `utils/roleHome.js` (`roleHome(role)`); `utils/classNames.js`.

**Auth & session (FE-01)** — all under `frontend/src/`.
| Surface | Contract |
|---|---|
| `context/AuthContext.jsx` | `AuthProvider`; `useAuth() → { user, token, role, mustChangePassword, initialising, login({email,password}), logout(), refreshUser(), changePassword({currentPassword,newPassword}), updateProfile({phone?,department?}) }`; `AUTH_TOKEN_KEY` / `AUTH_USER_KEY` (sessionStorage). |
| `api/auth.api.js` | `login`, `changePassword`, `logout`, `getMe`, `updateProfile` (named + default object). |
| `api/axiosClient.js` | adds `setPasswordChangeRequiredHandler(fn)` and `isLoginRequest(config)` to the FE-00 surface (login 401 stays inline; all other 401s clear the session; `403 AUTH_PASSWORD_CHANGE_REQUIRED` forces the change page). |
| `components/layout/ProtectedRoute.jsx` | `{ roles?: string[], children? }`; redirects unauth → `/login` (state `{from}`), forced change → `/change-password`, wrong role → `roleHome(role)`. |
| `components/layout/AuthLayout.jsx` | `{ children }`; institutional banner + dotted canvas, no role nav or footer (Page 1 wireframe). |
| `components/layout/AppLayout.jsx` / `InstitutionalHeader.jsx` | new optional `navDisabled?: boolean` keeps the D-26 links visible but inert. |
| `utils/passwordPolicy.js` | `PASSWORD_MIN_LENGTH=8`, `PASSWORD_MAX_LENGTH=64`, `PASSWORD_POLICY_MESSAGE`, `validatePassword(pw) → string|null`, `validateChangePasswordForm({currentPassword,newPassword,confirmPassword}) → errors`. |

**Admin workspace (FE-09/FE-10/FE-11)** — all under `frontend/src/`.
| Surface | Contract |
|---|---|
| `api/admin.api.js` | `listUsers(params) → {items, meta}`, `createUser(payload) → AdminUser`, `updateUser(userId, payload) → AdminUser`, `resetUserPassword(userId, temporaryPassword) → Promise<void>`, `createCategory(payload) → Category`, `updateCategory(categoryId, payload) → Category`, `listCommittees() → Committee[]` (re-export of the catalog implementation), `auditLogs(params) → {items: AuditLog[], meta}` (GET `/admin/audit-logs`), `exportAuditLogs(params) → {blob, filename, truncated}` (GET `/admin/audit-logs/export` as a blob; parses `Content-Disposition` + `X-Export-Truncated`), `stats() → AdminStats` (GET `/admin/stats`); named exports + default object. |
| `pages/admin/adminPanels.js` | `ADMIN_PANELS: [{path, label, element}]` with paths relative to `/admin`; the only file FE-10/FE-11 edit to register a tab. |
| `pages/admin/AdminWorkspace.jsx` | Shell: page title + one subtitle, navy split-panel nav (`aria-label="Admin sections"`), renders `<Outlet/>`. |
| `pages/admin/panels/UsersPanel.jsx` | Users CRUD panel: debounced search, role/status filters, 6-column paginated table, dialogs, success notices. |
| `pages/admin/panels/CategoriesPanel.jsx` | Categories panel: active+inactive 6-column table, create/edit dialog, activate/deactivate confirm; reads `GET /categories?includeInactive=true&limit=50` + `GET /committees`; no committee write UI (D-12). |
| `pages/admin/panels/OverviewPanel.jsx` | System-stats panel: 4 KPI cards + per-status and per-committee aggregate tables from `GET /admin/stats`; loading/error/retry states; no ticket content (D-12). |
| `pages/admin/panels/AuditLogsPanel.jsx` | Read-only audit browser: action/date filters, 6-column paginated table, Details `CalloutBox` (before/after/metadata JSON), CSV export via authenticated blob + truncation notice; no mutate controls. |
| `utils/downloadBlob.js` | `downloadBlob(blob, filename)` — object-URL anchor click + revoke; used by the audit export (D-21). |
| `constants/auditActions.js` | `AUDIT_ACTIONS` (D.5 catalogue, mirrors the backend constant), `AUDIT_ACTION_VALUES`; feeds the audit filter dropdown. |
| `pages/admin/panels/CategoryFormDialog.jsx` | `{open, mode: 'create'\|'edit', category?, committees, onClose, onSaved(saved, mode)}` — name/committee/priority/description; committee select locked on edit. |
| `pages/admin/UserFormDialog.jsx` | `{open, mode: 'create'\|'edit', user?, committees, onClose, onSaved(saved, mode)}`. |
| `pages/admin/ResetPasswordDialog.jsx` | `{open, user, onClose, onDone(user)}` — temporary password, never echoed back. |
| `pages/admin/UserStatusDialog.jsx` | `{open, user, onClose, onDone(updatedUser)}` — deactivate/reactivate confirmation with inline lockout errors. |

**Complainant & committee ticket data (FE-02/FE-03)** — all under `frontend/src/`.
| Surface | Contract |
|---|---|
| `api/tickets.api.js` | `list(params) → {items: TicketListItem[], meta}`, `summary(params?) → Summary`, `create(payload) → TicketDetail`, `get(ticketId) → TicketDetail`, `history(ticketId, params?) → {items: HistoryEntry[], meta}`, `messages(ticketId, params?) → {items: Message[], meta}`, `postMessage(ticketId, payload) → {message: Message, ticketStatus}`, `transition(ticketId, payload) → TicketDetail`, `feedback(ticketId, payload) → {feedback}`, `assign(ticketId, payload) → TicketDetail`, `setPriority(ticketId, payload) → TicketDetail`, `uploadAttachments(ticketId, files, {isInternal?}?) → Attachment[]`, `downloadAttachment(attachmentId) → {blob, filename}` (named exports + default object; shared by complainant, committee and detail pages). |
| `api/catalog.api.js` | `categories(params?) → Category[]` — GET `/categories` (active-only for non-admins; server-side paginated, callers pass `limit`); `listCommittees(params?) → Committee[]` — GET `/committees` with `limit: 50` default (shared with FE-10); `committeeMembers(committeeId) → CommitteeMember[]` — GET `/committees/:committeeId/members` (FE-07). |
| `hooks/usePaginatedQuery.js` | `usePaginatedQuery(queryFn, params?, {enabled?, initialPage?}?) → {items, meta, page, setPage, loading, error, reload}`; resets to page 1 when `params` change and ignores stale responses. |
| `pages/complainant/ComplainantDashboard.jsx` | Route element for `/dashboard` (complainant roles): 4 KPI cards from `/tickets/summary` + Active/Resolved paginated table. |
| `pages/complainant/NewGrievancePage.jsx` | Route element for `/tickets/new` (complainant roles): validated submit form; on success navigates to `/tickets/:id` with `state.flash = {variant, message}`. |
| `pages/committee/CommitteeDashboard.jsx` | Route component for `/committee` (all cases) and `/committee/assigned` (`assignedToMe=true` preset); reads `user.committeeIds`, `GET /tickets/summary`, `GET /tickets`; no props. |

**Grievance detail workspace (FE-04)** — all under `frontend/src/`.
| Surface | Contract |
|---|---|
| `hooks/useTicket.js` | `useTicket(ticketId) → {ticket, history, historyMeta, loading, error, historyError, reload, loadMoreHistory, loadingMoreHistory}`; `reload()` refetches detail + history (page 1) and replaces state; `loadMoreHistory()` appends the next ascending page; errors are `{status, code, message}`. |
| `pages/shared/GrievanceDetailPage.jsx` | Route element for `/tickets/:ticketId` (all authenticated roles; ADMIN gets the friendly 403 state). Renders the 65/35 workspace and owns three extension slots with stable props `{ticket, reload}`: `ConversationSlot` (left-bottom, FE-05), `ActionPanelSlot` (right, below metadata, FE-06/FE-07), `AttachmentsSlot` (inside the details card, FE-08). Also renders `location.state.flash` from FE-02. |
| `components/ticket/CaseHeader.jsx` | `{ticket, backTo}` — role-home back link + `GRV-…: Subject` serif title. |
| `components/ticket/CaseDetailsCard.jsx` | `{ticket, role?, children?}` — 4px accent (crimson when URGENT), Category/Status/Complainant, faculty-only complainant profile block (only DTO-present fields), Description, `children` (AttachmentsSlot), resolution callout. |
| `components/ticket/ResolutionCallout.jsx` | `{resolution}` — renders nothing when null; summary + resolved-by + IST date. |
| `components/ticket/CaseMetaPanel.jsx` | `{ticket}` — Current Status, Priority, Assigned To/“Unassigned”, Reopen Count when >0, feedback summary when present. |
| `components/ticket/ActivityTimeline.jsx` | `{entries?, meta?, error?, onLoadMore?, loadingMore?}` — ascending STATUS_CHANGE + ASSIGNMENT entries, IST times, SYSTEM actor as “System”, “Load more activity” when more pages exist. |
| `components/ticket/ConversationThread.jsx` | `{ticket, reload?}` — ascending messages, `CalloutBox` for internal notes, `isComplainant` marker, "Load earlier" pagination, mounts `MessageComposer`, calls `reload()` on status change (FE-05). |
| `components/ticket/MessageComposer.jsx` | `{ticket, onPosted?}` — `ticket.actions`-driven 1–4000 composer, Public Reply / Internal Note radio (only when `canPostInternalNote`), `409 TICKET_CLOSED` read-only notice, inline field errors (FE-05). |
| `components/ticket/complainant/ComplainantActions.jsx` | `{ticket, reload}` — complainant `Confirm & Close` (confirm modal), `Reopen Grievance` (`ReopenDialog`), and `FeedbackForm` / read-only feedback summary driven by `ticket.actions` (FE-06). |
| `components/ticket/complainant/ReopenDialog.jsx` | `{open, ticketId, onClose, onReopened, onPolicyViolation?}` — 15–1000 char reason modal with `409 TICKET_REOPEN_POLICY_VIOLATION` handling (FE-06). |
| `components/ticket/complainant/FeedbackForm.jsx` | `{ticket, onSubmitted?}` — keyboard-accessible 1–5 star radiogroup + optional ≤1000 char comment, read-only post-submit state, `409 FEEDBACK_ALREADY_SUBMITTED` handling (FE-06). |
| `components/ticket/committee/CommitteeActions.jsx` | `{ticket, reload}` — committee `AssignControl`, `PriorityControl`, `TransitionButtons` driven strictly by `ticket.actions` (FE-07). |
| `components/ticket/committee/AssignControl.jsx` | `{ticket, onAssigned}` — lazy committee-member select (name + designation, no emails) + optional note (FE-07). |
| `components/ticket/committee/PriorityControl.jsx` | `{ticket, onUpdated}` — priority select + update button (FE-07). |
| `components/ticket/committee/TransitionButtons.jsx` | `{ticket, onTransitioned}` — `allowedTransitions` buttons + `RequestInfoDialog` / `ResolveDialog` (FE-07). |
| `components/ticket/FileDropField.jsx` | `{id?, label?, files, onChange, error?, onValidationError?, disabled?}` — client-validated ≤3 files, ≤5 MB, PDF/JPG/PNG picker with remove (FE-08). |
| `components/ticket/AttachmentList.jsx` | `{attachments?}` — attachment list with type/size/uploader/IST time, internal label, and authenticated blob download (FE-08). |
| `components/ticket/AttachmentUploader.jsx` | `{ticket, onUploaded}` — `actions.canUploadAttachment`-gated uploader with committee-only internal checkbox (FE-08). |

---

## 6. Open Questions / Spec Conflicts  *(append; humans resolve)*
| # | Date | Raised by | Question / conflict | Safest reading adopted | Resolved? |
|---|---|---|---|---|---|
| 1 | 2026-12-13 | deepseek-v4.1-flash (FE-00) | Spec 04 §4.1.1 names `--color-navy-dark` (#0F234A) as the footer background, but §4.3.2 and the FE-00 acceptance criteria use #0B1933 for the footer. | Tokenised the wireframe value as `--color-footer-bg: #0B1933` and used it for the footer; `--color-navy-dark` (#0F234A) remains the nav bar. | No |
| 2 | 2026-12-14 | be00-agent (BE-00) | D-24 calls its env list "full", but BE-00 AC-6 requires testing the global limiter with a low limit "via env override"; no rate-limit variables are listed. | Added optional `RATE_LIMIT_MAX` (default 300) and `RATE_LIMIT_WINDOW_MS` (default 900000) to `config/env.js`; `.env.example` lists them commented. D-16 values remain the defaults, so no behaviour changes for normal runs. | No (non-blocking) |
| 3 | 2026-12-14 | be02-agent (BE-02) | The seed must validate only `MONGO_URI/ADMIN_EMAIL/ADMIN_INITIAL_PASSWORD` (not `JWT_SECRET`), but the audit module transitively imports `shared/logger.js`, whose top-level `require('../config/env')` fails without `JWT_SECRET`. | `seedInit.js` lazily loads `modules/audit` after supplying a process-local placeholder `JWT_SECRET` **only when one is absent**; the seed never validates or uses JWT signing. BE-02 deliberately does not edit BE-00's logger/env files. | No (non-blocking; may be removed if the logger is later made env-lazy) |
| 4 | 2026-12-14 | be05-agent (BE-05) | D-25 says every list endpoint is paginated (`page/limit` + `meta`), but ADD D.2 defines `GET /committees/:committeeId/members` as `CommitteeMember[]` for the assignment dropdown. | `/committees` and `/categories` return the paginated envelope; the members endpoint returns the complete array (no `page/limit`) so the dropdown can never silently miss members beyond page 1. | No |
| 5 | 2026-12-14 | fe01-agent (FE-01) | Design Reference Guide §4.1.1 assigns `--color-royal-accent` (#2557D6) to "primary CTA buttons", but the Page 1 login wireframe (§4.4) draws the Sign In button in navy `#163269`. | Followed the page-specific wireframe: the login submit is full-width navy (via a CSS-module override on the shared Button). All other primary CTAs stay royal. | No (cosmetic) |
| 6 | 2026-12-14 | fe04-agent (FE-04) | D-19 prose says complainants see their own `complainant` minimal block, but D.1 defines the complainant caller's `TicketListItem`/`TicketDetail` as **omitting** `complainant` (and BE-06/BE-07 return none). | The details card renders the Complainant row only when the DTO provides it; it never fabricates one for complainants. | No |

---

## 7. Deviations from ADD / specs  *(must be justified, with the human approval reference)*
*(none)*

---

## 8. Known Issues & Handoff Notes
### Known issues
- FE-00: Vitest prints React Router v6 `v7_startTransition` / `v7_relativeSplatPath` future-flag warnings to stderr. Harmless; suites pass. Opt in only when upgrading to router v7.
- BE-00: when `mongodb-memory-server` falls back to a system `mongod` whose version differs from its default (e.g. 8.0.40 vs 7.0.24) it prints a non-fatal “Possible version conflict / Using SystemBinary” warning. Tests pass; set `MONGOMS_SYSTEM_BINARY`/`MONGOMS_VERSION` to silence it.
- BE-01/BE-06/BE-09: `AuditLog`, `TicketStatusHistory` and (since BE-09) `TicketAssignment` use `enforceImmutability`. BE-11 must attach the same plugin to `TicketMessage` when that schema is created (D-08). Audit HTTP routes are intentionally absent until BE-13. **Resolved by BE-11**: `TicketMessage` now uses the plugin too.
- BE-02: `seedInit.js` sets a process-local placeholder `JWT_SECRET` only when none is supplied, because `shared/logger.js` (BE-00) eagerly loads `config/env`. No token is signed and nothing is persisted; see §6 row 3. Remove this workaround if logger/env is made lazy later.
- BE-03: the login limiter is a module-level in-memory store (10 attempts / 15 min / IP). It is shared by every app instance in the same Node process, so test files that log in repeatedly must reset it via `loginLimiter.resetKey(...)` (exported from `auth.routes.js`, not the public module index). A multi-process deployment would need a shared rate-limit store.
- BE-03: `middlewares/auth.js` lazy-requires `modules/auth` and `modules/users` inside `authenticate` to break the router/load-time cycle (`users.router` → `middlewares/auth` → `modules/users`). Do not convert those to top-level requires.
- BE-04/BE-05 merge note: both tickets touched `modules/users/{index,dto,service}.js` and `routes/v1/index.js`; the wave coordinator resolved the conflicts by keeping both sides (`adminRouter` + `catalog.router`, `toAdminUser` + `toCommitteeMember`, admin functions + `listCommitteeMembers`). Re-run the full backend suite after any further edits there.
- BE-05: `GET /categories` is paginated with the D-25 defaults (page 1, limit 20). FE-10's admin panel should pass `limit=50` (or use the pagination bar) to be sure it sees every category once more than 20 exist.
- BE-05: `GET /committees/:committeeId/members` deliberately returns all matching members (see §6 row 4); FE-07 can render it directly. Committee-scope enforcement lives in `catalog.service.listCommitteeMembersForActor` (route `requireRole` only covers ADMIN/COMMITTEE_FACULTY): ADMIN any committee, COMMITTEE_FACULTY only own `committeeIds`, all other roles 403.
- FE-01: `ComingSoon` stubs remain in `App.jsx` for `/dashboard`, `/tickets/new`, `/committee`, `/committee/assigned`, `/tickets/:ticketId` and `/admin/*`; FE-02…FE-11 must replace them with the real pages.
- FE-01: `/change-password` is reachable by URL for any authenticated user (not linked in the nav) so users can rotate a password voluntarily; the forced-change gate still traps everyone whose `mustChangePassword` is true. The axios password-change handler only flips `mustChangePassword` in AuthContext; a page rendered outside `ProtectedRoute` would not redirect automatically.
- BE-06: committee and ADMIN callers get `403 RBAC_FORBIDDEN` from `GET /tickets`, `GET /tickets/:id` and `GET /tickets/summary` until BE-07. This is deliberate (no cross-scope leak) but means the ADMIN metadata-only list (D-12) is not available yet; BE-07 extends `ticket.access.js` rather than the routes. `POST /tickets` remains complainant-only by route. **Resolved by BE-07** (committee scopes + ADMIN metadata list delivered).
- BE-06: `GET /tickets` filter validation rejects unknown `status`/`priority` CSV values with `400 VALIDATION_ERROR`; sending both `status` and `scope` is allowed and intersected (empty intersection returns an empty page, not a 400). `categoryId`/`committeeId` are optional narrowing filters for complainants.
- BE-06: `TicketStatusHistory.fromStatus` uses the status enum with a `null` default; Mongoose skips enum validation for null, so system rows (`changedById: null`) remain valid (D-06). `autoCloseExpired` returns `0` and writes nothing until BE-08.
- BE-07: the ADMIN list item follows D.1 exactly and has no `lastActivityAt` (sorting still uses it server-side); FE-09 should render `updatedAt` for the "Updated" column.
- BE-07: `assignedToMe` is parsed to a boolean but ignored for non-committee roles (D.2 annotates it as committee-only) rather than rejected; committee callers may combine it with every other filter.
- BE-07: committee list complainant blocks are batch-loaded after the page query via `users.findPublicProfiles`; a requester that no longer exists yields no `complainant` block instead of a raw id. Detail populates `requesterId` directly.
- BE-07: `GET /tickets/:id` for ADMIN returns `404 RESOURCE_NOT_FOUND` for an unknown id but `403 RBAC_FORBIDDEN` for an existing one (D-12 ordering: existence first, then scope).
- FE-09: `/admin/overview`, `/admin/categories` and `/admin/audit-logs` render registry stubs until FE-11/FE-10 deliver the real panels; the shell, routes and left-panel tabs are final. **Resolved by FE-10/FE-11**: all four panels are real now.
- FE-09: `api/admin.api.js` carries `listCommittees` (a catalog endpoint) to respect FE-09's file scope; FE-10 should move it to `api/catalog.api.js` when it adds the category calls.
- FE-09: row action controls are compact text buttons (matching the Page 6 wireframe), not 44px controls; only primary CTAs use the shared 44px `Button`.
- FE-02: `/tickets/:ticketId` was the FE-04 `ComingSoon` stub, so the post-submit success banner is only carried in router state (`location.state.flash = { variant: 'success', message: 'Grievance GRV-… submitted successfully.' }`); FE-04 must render it. **Resolved by FE-04**: `GrievanceDetailPage` renders `location.state.flash` as an `InlineAlert`.
- FE-02: the Page 2 wireframe offers "row click / `>` link"; only the `>` View link is implemented because the shared `DataTable` primitive has no row-click contract and was outside FE-02's file scope.
- FE-03: urgent priority is signalled with crimson text on the Priority cell only; the shared `DataTable` (FE-00) exposes no row-level class hook, so a whole-row accent would require changing a primitive outside FE-03's file scope.
- FE-02/FE-03 merge: `api/tickets.api.js` and `api/catalog.api.js` were shared surfaces. The wave 3c coordinator unified the ticket API on FE-02's names (`list`, `summary`, `create`, `get`) and updated FE-03's page/tests; `catalog.api.js` exports both `categories` and `listCommittees`. `admin.api.js` still duplicates `listCommittees` from FE-09 until FE-10.
- BE-10: the feedback handler lives inline in `ticket.routes.js` (BE-10's file scope excludes the controller) and calls `ticket.service.submitFeedback`; `submitFeedback` is not exported from `tickets/index.js` because no other module consumes it. If a later ticket needs it across modules, move the handler into the controller and export the service function then.
- BE-11: message posting bumps `Ticket.lastActivityAt` by saving the document returned by `tickets.loadTicketForUser` (a single-field `$set`) because BE-11's file scope excludes `ticket.service.js`. If a later ticket adds a tickets-level `touch`/activity helper, switch the conversations service to it. Auto-resume catches operational errors (lost CAS) and reports the freshest status instead of failing after the message is stored; non-operational errors still propagate.
- FE-04: the activity timeline loads history ascending in pages of 50; "Load more activity" appends the next page. `useTicket.reload()` refetches detail + history page 1 and replaces state (the previous ticket stays visible while the request is in flight, then is replaced).
- FE-04: extension slots are empty `div[data-slot="…"]` containers in `GrievanceDetailPage.jsx` with stable props `{ticket, reload}`; FE-05/06/07/08 should replace only their own slot body to stay merge-safe. `CaseDetailsCard` takes `role` because it gates complainant contact fields to `COMMITTEE_FACULTY`.
- FE-10: the Categories panel requests `GET /categories` with `{includeInactive: true, limit: 50}` (D-25's cap) and has no pagination bar; a catalog with more than 50 categories would silently miss rows. Add the `PaginationBar` pattern from UsersPanel if the catalog grows. Mutations (create/edit/toggle) update local state from the returned `Category` DTO instead of refetching.
- FE-10: `api/admin.api.js` no longer owns `listCommittees`; it re-exports the implementation from `api/catalog.api.js` so FE-09's `UsersPanel`/`UserFormDialog` imports keep working. Import from `catalog.api.js` directly in new code.
- FE-10: `CategoryFormDialog` lives under `pages/admin/panels/` (not next to FE-09's dialogs in `pages/admin/`) to stay inside the ticket's "Files touched" glob. The committee select is disabled when editing because BE-05's `PATCH /categories/:id` schema is strict and does not accept `committeeId`.
- BE-13: JSON export is the raw `AuditLog[]` file body (no success envelope) and CSV is BOM-prefixed with CRLF; the 10,000-row cap/`X-Export-Truncated` path is covered at service level with an injected `cap` (not by inserting 10,001 rows). `users.byRole` counts every account (active + inactive). Audit list/export populate `actorId` through Mongoose `populate`, so the `User` model must be registered (the app always loads it; an audit-only test that never imports users would see null actor names).
- FE-11: the audit date filters are IST calendar days converted to UTC ISO bounds (`from` = 00:00 IST, `to` = 23:59:59.999 IST) so the End Date includes the whole day; the backend compares `createdAt` with `$gte`/`$lte`.
- FE-11: `X-Export-Truncated` and `Content-Disposition` are custom headers. They are readable in dev because the Vite proxy makes the API same-origin; a cross-origin deployment would need `exposedHeaders` in the backend CORS config (`backend/src/app.js`, outside FE-11's file scope). `admin.api.exportAuditLogs` reads headers defensively (plain objects and `AxiosHeaders`) and falls back to `audit-logs-export.<format>`.
- FE-11: the Details expansion renders one selected entry in a `CalloutBox` below the table because the shared `DataTable` has no expandable-row contract; `adminWorkspace.test.jsx` and `appRoutes.test.jsx` now mock `api/admin.api` (they render the real overview/audit panels).
### Handoff notes (for IN_PROGRESS tickets)
*(none)*

---

## 9. Session Log  *(append only; one line per session)*
| Date | Session | Tickets touched | Outcome |
|---|---|---|---|
| 2026-12-13 | planning | — | Specs reviewed; ADD, PLAN, 28-ticket set, state.md created |
| 2026-12-13 | deepseek-v4.1-flash | FE-00 | Frontend scaffold + design system delivered; lint/test/build green; FE-00 DONE. Ready queue now BE-00. |
| 2026-12-14 | be00-agent | BE-00 | Backend walking skeleton delivered; lint + 8 suites / 23 tests green; manual boot/health/404 verified. Ready queue now BE-01. |
| 2026-12-14 | be01-agent | BE-01 | Audit module + immutable plugin delivered; lint + 10 suites / 38 tests green. Ready queue now BE-02. |
| 2026-12-14 | be02-agent | BE-02 | Identity/catalog models + bcrypt-12 password helper + idempotent seed delivered; lint + 12 suites / 50 tests green. Ready queue now BE-03. |
| 2026-12-14 | be03-agent | BE-03 | Auth (login/change-password/logout/me) + authenticate/requireRole + PATCH /users/me delivered; lint + 13 suites / 61 tests green. Ready queue now BE-04, BE-05, FE-01. |
| 2026-12-14 | be04-agent | BE-04 | Admin user management delivered in isolated worktree; lint + 14 suites / 70 tests green (9 new). BE-04 DONE; BE-13 still waits on BE-06. |
| 2026-12-14 | be05-agent | BE-05 | Catalog API (`/committees`, `/categories` read/create/update) + committee members endpoint delivered in isolated worktree; lint + 14 suites / 68 tests green. BE-06 is now unblocked. |
| 2026-12-14 | fe01-agent | FE-01 | Auth UI, route guards and profile delivered in isolated worktree; lint + 19 suites / 73 tests + build green; FE-01 DONE. |
| 2026-12-14 | wave2-coordinator | BE-04, BE-05, FE-01 | Wave 2 merged from worktrees (`ticket/BE-04`, `ticket/BE-05`, `ticket/FE-01`); users/routes merge conflicts resolved keeping both sides; ledger reconciled. Ready queue now BE-06, FE-09. |
| 2026-12-14 | be06-agent | BE-06 | Tickets module (models, create/list/detail/summary, DTOs, access gate, no-op auto-close hook) delivered; lint + 16 suites / 86 tests green. Ready queue now FE-09, BE-13, FE-02. |
| 2026-12-14 | be07-agent | BE-07 | Committee/ADMIN visibility, scope filters and D-19 identity masking delivered in isolated worktree; lint + 18 suites / 99 tests green (2 new suites / 13 new tests). BE-07 DONE → BE-08 and FE-03 unblocked. |
| 2026-12-14 | fe09-agent | FE-09 | Admin workspace shell + panel registry + users CRUD delivered in isolated worktree; lint + 21 suites / 88 tests + build green. Ready queue now FE-10, BE-13, FE-02. |
| 2026-12-14 | wave3b-coordinator | BE-07, FE-09 | Wave 3b merged from worktrees (`ticket/BE-07`, `ticket/FE-09`); ledger conflict resolved keeping both sides; exit gate re-ran full backend + frontend gates on master. Wave 3c (FE-02 ‖ FE-03) next. |
| 2026-12-14 | fe02-agent | FE-02 | Complainant dashboard + new-grievance form delivered in isolated worktree; lint + 23 suites / 106 tests + build green; FE-02 DONE. |
| 2026-12-14 | fe03-agent | FE-03 | Committee dashboard (`/committee`, `/committee/assigned`) delivered in isolated worktree: scoped title/switcher, 4 KPI cards, server-side filters, masked complainant column, pagination; lint + 22 suites / 103 tests + build green. FE-03 DONE pending merge. |
| 2026-12-14 | wave3c-coordinator | FE-02, FE-03 | Wave 3c merged from worktrees (`ticket/FE-02`, `ticket/FE-03`); shared `tickets.api.js`/`catalog.api.js`/`state.md` conflicts resolved keeping both capabilities; exit gate re-ran full frontend lint + tests + build on master. Wave 3 complete. |
| 2026-12-14 | be09-agent | BE-09 | Assignment & priority delivered: `TicketAssignment` immutable model, assignment/priority endpoints with CAS + D-14.1 statuses, policy/actions, merged history timeline; lint + 20 suites / 119 tests green (1 new suite / 8 new tests). BE-09 DONE → FE-07's BE dependency satisfied. |
| 2026-12-14 | be10-agent | BE-10 | Post-resolution feedback delivered: owner-only once-per-ticket `POST /tickets/:ticketId/feedback` with CAS on `feedback.submittedAt`, policy `canSubmitFeedback`, audit (rating only) and `lastActivityAt` bump; lint + 21 suites / 126 tests green (1 new suite / 7 new tests). BE-10 DONE → FE-06 now waits only on FE-04. |
| 2026-12-14 | be11-agent | BE-11 | Messages & internal-note isolation delivered: conversations module + immutable `TicketMessage`, query-level complainant filter, D-13 role matrix, D-14.5 auto-resume, `MESSAGE_POSTED` audit; lint + 22 suites / 134 tests green (1 new suite / 8 tests). BE-11 DONE → FE-05 now waits only on FE-04. |
| 2026-12-14 | be12-agent | BE-12 | Attachments delivered: `Attachment` model, multer diskStorage + magic-byte validation, upload/download endpoints with internal-note isolation and streamed safe headers, detail `attachments[]`; lint + 23 suites / 142 tests green (1 new suite / 8 tests). BE-12 DONE → FE-08 now waits only on FE-04. |
| 2026-12-14 | fe04-agent | FE-04 | Grievance detail read view + timeline delivered: 65/35 workspace, metadata panel, resolution callout, role-aware ADMIN/403/404 states, three merge-safe extension slots, `useTicket` + `history` API; lint + 25 suites / 138 tests + build green. FE-04 DONE → FE-05…FE-08 now startable. |
| 2026-12-14 | fe10-agent | FE-10 | Admin categories panel delivered: active+inactive 6-column table, create/edit dialog with `CATEGORY_DUPLICATE` name mapping, activate/deactivate confirmation, no committee write UI (D-12); `admin.api.js` now re-exports the catalog `listCommittees`; lint + 26 suites / 144 tests + build green. FE-10 DONE → ready queue BE-13, FE-05…FE-08. |
| 2026-12-14 | be13-agent | BE-13 | Admin audit-log query/export (CSV+JSON, D-21) + system stats delivered: audit admin routes, reporting module, `tickets.countsForStats`/`users.countsForStats`; lint + 25 suites / 154 tests green. BE-13 DONE → BE-14 and FE-11 unblocked. |
| 2026-12-14 | fe11-agent | FE-11 | Admin audit logs + overview panels delivered: 6-column read-only audit table with action/date filters, details JSON callout and authenticated CSV export (server filename + truncation notice); 4-KPI overview with per-status/per-committee tables from `/admin/stats`; both FE-11 stubs replaced in `adminPanels.js`; lint + 30 suites / 161 tests + build green. FE-11 DONE → only BE-14 and FE-05…FE-08 remain before FE-12. |
| 2026-12-14 | fe05-agent | FE-05 | Conversation thread delivered: `ConversationThread` + `MessageComposer` in `ConversationSlot`, `tickets.api.js` (`messages`, `postMessage`), `CalloutBox` internal notes, `Load earlier` pagination, `409 TICKET_CLOSED` notice, auto-resume `reload()`; lint + 31 suites / 170 tests + build green. FE-05 DONE. |
| 2026-12-14 | fe06-agent | FE-06 | Complainant resolution actions delivered: `ComplainantActions`, `ReopenDialog`, `FeedbackForm` in `ActionPanelSlot`, `tickets.api.js` (`transition`, `feedback`); lint + 32 suites / 176 tests + build green. FE-06 DONE. |
| 2026-12-14 | fe07-agent | FE-07 | Committee workflow actions delivered: `CommitteeActions`, `AssignControl`, `PriorityControl`, `TransitionButtons`, `RequestInfoDialog`, `ResolveDialog` in `ActionPanelSlot`, `tickets.api.js` (`assign`, `setPriority`), `catalog.api.js` (`committeeMembers`); lint + 33 suites / 180 tests + build green. FE-07 DONE. |
| 2026-12-14 | fe08-agent | FE-08 | Attachments UI delivered: `FileDropField`, `AttachmentList`, `AttachmentUploader` in `AttachmentsSlot`, `NewGrievancePage` two-step create + partial-failure flash, `tickets.api.js` (`uploadAttachments`, `downloadAttachment`); lint + 34 suites / 184 tests + build green. FE-08 DONE — Wave 5 complete. |

---

## 10. Non-negotiable guardrails (quick card)
- **No** OAuth/SSO/OTP/email/SMS/demo data. **No** `fullName`, `canSubmitTickets`, old committee codes (`ACAD_EXAM`, …).
- Complainant masking for `COMMITTEE_STUDENT` (D-19). Internal notes never reach complainants (query-level filter).
- `TicketMessages`, `TicketStatusHistory`, `TicketAssignments`, `AuditLogs` are append-only (D-08).
- ADMIN never reads ticket content (D-12). Audit logs never store free text / password hashes (D-18).
- Backend: import other modules only via their `index.js`. Frontend: axios only in `api/axiosClient.js`; UI rules come from the server `actions` block.
- Frontend: Design Reference Guide first, tokens only, ≤4 nav links, ≤4 KPI cards, ≤6 table columns, 44px primary buttons.
- One ticket = backend **or** frontend, never both.
