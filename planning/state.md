# state.md — Project Ledger (READ THIS FIRST)

> **Project:** Resolve-with-0 Grievance Redressal Portal (MERN prototype)
> **Ledger owner:** every agent/developer, every session. Keep this file accurate — it is the only memory shared between chat sessions.
> **Last updated:** 2026-12-14 · by: wave3c-coordinator (merged FE-02 + FE-03)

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
**Startable now:** `BE-08`, `BE-13`, `FE-10` (FE-02 and FE-03 are both DONE and merged).

Parallelism guide (after the listed tickets are DONE):
- after **BE-06** → `BE-13` (BE-04 already DONE), `FE-02` ✅ both unblocked
- after **BE-07** → `FE-03`
- after **BE-08** → `BE-09`, `BE-10`, `BE-11`, `BE-12`, `FE-04` in parallel
- after **FE-04** → `FE-05`, `FE-06`, `FE-07` in parallel (each only edits its own slot component + a one-line slot wiring in `GrievanceDetailPage.jsx` — resolve trivial merge conflicts there by keeping both lines)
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
| BE-08 | Workflow engine: FSM, history, auto-close | BE-07 | TODO | | | | |
| BE-09 | Assignment & priority | BE-08 | TODO | | | | |
| BE-10 | Feedback | BE-08 | TODO | | | | |
| BE-11 | Messages & internal-note isolation | BE-08 | TODO | | | | |
| BE-12 | Attachments (upload / download) | BE-08 | TODO | | | | |
| BE-13 | Admin audit-log query/export & stats | BE-04, BE-06 | TODO | | | | |
| BE-14 | API verification & hardening | BE-00…BE-13 | TODO | | | | |
| FE-00 | Frontend scaffolding & design system | — | DONE | deepseek-v4.1-flash | 2026-12-13 | 2026-12-13 | Vite+React shell, 12 primitives, gallery, axios client; 43 tests green |
| FE-01 | Auth UI, route guards & profile | FE-00, BE-03 | DONE | fe01-agent | 2026-12-14 | 2026-12-14 | Auth session, guards, profile; 19 suites / 73 tests + lint + build green |
| FE-02 | Complainant dashboard & submit grievance | FE-01, BE-06 | DONE | fe02-agent | 2026-12-14 | 2026-12-14 | Dashboard KPIs + Active/Resolved table + submit form; 2 new suites / 18 tests, full suite 23/106 + lint + build green |
| FE-03 | Committee dashboard | FE-01, BE-07 | DONE | fe03-agent | 2026-12-14 | 2026-12-14 | Committee queue + assigned route, KPI cards, server-side filters, masked complainant column; 15 new tests (22 suites / 103 total) + lint + build green |
| FE-04 | Grievance detail (read view + timeline) | FE-01, BE-08 | TODO | | | | |
| FE-05 | Conversation thread | FE-04, BE-11 | TODO | | | | |
| FE-06 | Complainant resolution actions | FE-04, BE-08, BE-10 | TODO | | | | |
| FE-07 | Committee workflow actions | FE-04, BE-05, BE-09 | TODO | | | | |
| FE-08 | Attachments UI | FE-02, FE-04, BE-12 | TODO | | | | |
| FE-09 | Admin workspace shell + users | FE-01, BE-04 | DONE | fe09-agent | 2026-12-14 | 2026-12-14 | Split-panel admin shell + panel registry + users CRUD dialogs; 2 new suites / 15 tests, full suite 21/88 + lint + build green |
| FE-10 | Admin categories panel | FE-09, BE-05 | TODO | | | | |
| FE-11 | Admin audit logs & overview panels | FE-09, BE-13 | TODO | | | | |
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

---

## 5. Interface Registry  *(public surfaces as actually built — update on every change)*
### Backend module interfaces (`modules/<m>/index.js`)
| Module | Exports | Added by | Consumed by |
|---|---|---|---|
| audit | `record({actor,actorRole,action,targetType,targetId,before,after,metadata,req})→Promise<void>`, `query(filters,{page,limit,skip})→{items,total}`, `streamForExport(filters,cap=10000)→AsyncGenerator` | BE-01 | all (record), BE-13 (query/export) |
| users | `normalizeEmail(email)`, `findById(id,{includePassword?})`, `findByEmail(email,{includePassword?})`, `findFirstAdmin()`, `createUser({name,email,password,role,designation,department?,institutionalId?,phone?,committeeIds?,isActive?,mustChangePassword?,tokenVersion?})` (asserts policy, bcrypt-12), `updateSelf(id,{phone?,department?})`, `recordLogin(id,at?)`, `bumpTokenVersion(id)`, `setPassword(id,password,{mustChangePassword?,bumpTokenVersion?})`, `listCommitteeMembers(committeeId)→Promise<CommitteeMember[]>` (active `COMMITTEE_STUDENT\|COMMITTEE_FACULTY` in that committee; DTO has no email), `findPublicProfiles(ids)→Promise<Map<id,{id,name,designation,role,email,phone,department,institutionalId}>>` (BE-07 batch lookup; never returns `passwordHash`), `toAuthUser(user)`, `toAdminUser(user)`, `toCommitteeMember(user)`, `router` (`PATCH /me`), `adminRouter` (ADMIN-only: `GET/POST /admin/users`, `PATCH /admin/users/:userId`, `POST /admin/users/:userId/reset-password`) | BE-02/03/04/05/07 | seed, auth, catalog (members), tickets (public profiles), admin routes; BE-09 assignment validation |
| catalog | `COMMITTEE_CODES`, `findCommitteeByCode`, `listCommittees(filter?)`, `findCategoryByName`, `listCategories(filter?)`, `upsertCommittee({code,name,description?,isActive?})`, `upsertCategory({name,description?,committeeId,defaultPriority?,isActive?})`, `router` (`GET /committees`, `GET /committees/:committeeId/members`, `GET /categories`, `POST /categories`, `PATCH /categories/:categoryId`), `resolveCategoryForTicket(categoryId)→{category,committee}` (throws `CATEGORY_INACTIVE`/`RESOURCE_NOT_FOUND`), `getCommitteeRefs(ids)→Map<string,{id,code,name}>` | BE-02/05 | seed; tickets (BE-06+); FE-02/FE-07/FE-10 |
| auth | `router` (`POST /login`, `POST /change-password`, `POST /logout`, `GET /me`), `authenticate`, `requireRole`, `verifyAccessToken(token)` | BE-03 | all protected routes; FE-01 |
| tickets | `router` (`POST /tickets`, `GET /tickets`, `GET /tickets/summary`, `GET /tickets/:ticketId`), `create({user,subject,description,categoryId,priority,requestId?})→populated ticket`, `list(user,filters,{skip,limit})→{items,total}` (complainant own-scope; committee `committeeId $in user.committeeIds` + `assignedToMe`; ADMIN metadata rows), `getById(user,ticketId)→populated ticket` (complainant/committee scopes; ADMIN 403), `summary(user,{committeeId?})→Summary` (complainant/committee; ADMIN 403), `autoCloseExpired(filter)→Promise<number>` (no-op stub until BE-08), `loadTicketForUser(user,ticketId)→populated ticket` (own / committee scope, 404 unknown, 403 out-of-scope), DTO builders `maskActor`, `toActor(user,{viewerRole?})`, `toComplainant`, `toAdminTicketListItem`, `toTicketListItem(ticket,{viewerRole?})`, `toTicketDetail(ticket,{viewerRole?})` | BE-06/07 | routes; BE-08…BE-13, FE-02 |
| conversations | *(planned)* `router`, `listVisibleAttachments` | BE-11/12 | tickets (this one function only) |
| reporting | *(planned)* `router` | BE-13 | — |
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

**Admin workspace (FE-09)** — all under `frontend/src/`.
| Surface | Contract |
|---|---|
| `api/admin.api.js` | `listUsers(params) → {items, meta}`, `createUser(payload) → AdminUser`, `updateUser(userId, payload) → AdminUser`, `resetUserPassword(userId, temporaryPassword) → Promise<void>`, `listCommittees() → Committee[]` (named exports + default object). |
| `pages/admin/adminPanels.js` | `ADMIN_PANELS: [{path, label, element}]` with paths relative to `/admin`; the only file FE-10/FE-11 edit to register a tab. |
| `pages/admin/AdminWorkspace.jsx` | Shell: page title + one subtitle, navy split-panel nav (`aria-label="Admin sections"`), renders `<Outlet/>`. |
| `pages/admin/panels/UsersPanel.jsx` | Users CRUD panel: debounced search, role/status filters, 6-column paginated table, dialogs, success notices. |
| `pages/admin/UserFormDialog.jsx` | `{open, mode: 'create'\|'edit', user?, committees, onClose, onSaved(saved, mode)}`. |
| `pages/admin/ResetPasswordDialog.jsx` | `{open, user, onClose, onDone(user)}` — temporary password, never echoed back. |
| `pages/admin/UserStatusDialog.jsx` | `{open, user, onClose, onDone(updatedUser)}` — deactivate/reactivate confirmation with inline lockout errors. |

**Complainant & committee ticket data (FE-02/FE-03)** — all under `frontend/src/`.
| Surface | Contract |
|---|---|
| `api/tickets.api.js` | `list(params) → {items: TicketListItem[], meta}`, `summary(params?) → Summary`, `create(payload) → TicketDetail`, `get(ticketId) → TicketDetail` (named exports + default object; shared by complainant and committee pages). |
| `api/catalog.api.js` | `categories(params?) → Category[]` — GET `/categories` (active-only for non-admins; server-side paginated, callers pass `limit`); `listCommittees(params?) → Committee[]` — GET `/committees` with `limit: 50` default (shared with FE-10). |
| `hooks/usePaginatedQuery.js` | `usePaginatedQuery(queryFn, params?, {enabled?, initialPage?}?) → {items, meta, page, setPage, loading, error, reload}`; resets to page 1 when `params` change and ignores stale responses. |
| `pages/complainant/ComplainantDashboard.jsx` | Route element for `/dashboard` (complainant roles): 4 KPI cards from `/tickets/summary` + Active/Resolved paginated table. |
| `pages/complainant/NewGrievancePage.jsx` | Route element for `/tickets/new` (complainant roles): validated submit form; on success navigates to `/tickets/:id` with `state.flash = {variant, message}`. |
| `pages/committee/CommitteeDashboard.jsx` | Route component for `/committee` (all cases) and `/committee/assigned` (`assignedToMe=true` preset); reads `user.committeeIds`, `GET /tickets/summary`, `GET /tickets`; no props. |

---

## 6. Open Questions / Spec Conflicts  *(append; humans resolve)*
| # | Date | Raised by | Question / conflict | Safest reading adopted | Resolved? |
|---|---|---|---|---|---|
| 1 | 2026-12-13 | deepseek-v4.1-flash (FE-00) | Spec 04 §4.1.1 names `--color-navy-dark` (#0F234A) as the footer background, but §4.3.2 and the FE-00 acceptance criteria use #0B1933 for the footer. | Tokenised the wireframe value as `--color-footer-bg: #0B1933` and used it for the footer; `--color-navy-dark` (#0F234A) remains the nav bar. | No |
| 2 | 2026-12-14 | be00-agent (BE-00) | D-24 calls its env list "full", but BE-00 AC-6 requires testing the global limiter with a low limit "via env override"; no rate-limit variables are listed. | Added optional `RATE_LIMIT_MAX` (default 300) and `RATE_LIMIT_WINDOW_MS` (default 900000) to `config/env.js`; `.env.example` lists them commented. D-16 values remain the defaults, so no behaviour changes for normal runs. | No (non-blocking) |
| 3 | 2026-12-14 | be02-agent (BE-02) | The seed must validate only `MONGO_URI/ADMIN_EMAIL/ADMIN_INITIAL_PASSWORD` (not `JWT_SECRET`), but the audit module transitively imports `shared/logger.js`, whose top-level `require('../config/env')` fails without `JWT_SECRET`. | `seedInit.js` lazily loads `modules/audit` after supplying a process-local placeholder `JWT_SECRET` **only when one is absent**; the seed never validates or uses JWT signing. BE-02 deliberately does not edit BE-00's logger/env files. | No (non-blocking; may be removed if the logger is later made env-lazy) |
| 4 | 2026-12-14 | be05-agent (BE-05) | D-25 says every list endpoint is paginated (`page/limit` + `meta`), but ADD D.2 defines `GET /committees/:committeeId/members` as `CommitteeMember[]` for the assignment dropdown. | `/committees` and `/categories` return the paginated envelope; the members endpoint returns the complete array (no `page/limit`) so the dropdown can never silently miss members beyond page 1. | No |
| 5 | 2026-12-14 | fe01-agent (FE-01) | Design Reference Guide §4.1.1 assigns `--color-royal-accent` (#2557D6) to "primary CTA buttons", but the Page 1 login wireframe (§4.4) draws the Sign In button in navy `#163269`. | Followed the page-specific wireframe: the login submit is full-width navy (via a CSS-module override on the shared Button). All other primary CTAs stay royal. | No (cosmetic) |

---

## 7. Deviations from ADD / specs  *(must be justified, with the human approval reference)*
*(none)*

---

## 8. Known Issues & Handoff Notes
### Known issues
- FE-00: Vitest prints React Router v6 `v7_startTransition` / `v7_relativeSplatPath` future-flag warnings to stderr. Harmless; suites pass. Opt in only when upgrading to router v7.
- BE-00: when `mongodb-memory-server` falls back to a system `mongod` whose version differs from its default (e.g. 8.0.40 vs 7.0.24) it prints a non-fatal “Possible version conflict / Using SystemBinary” warning. Tests pass; set `MONGOMS_SYSTEM_BINARY`/`MONGOMS_VERSION` to silence it.
- BE-01/BE-06: only `AuditLog` and `TicketStatusHistory` currently use `enforceImmutability`. BE-09 must attach the same plugin to `TicketAssignment` and BE-11 to `TicketMessage` when those schemas are created (D-08). Audit HTTP routes are intentionally absent until BE-13.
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
- FE-09: `/admin/overview`, `/admin/categories` and `/admin/audit-logs` render registry stubs until FE-11/FE-10 deliver the real panels; the shell, routes and left-panel tabs are final.
- FE-09: `api/admin.api.js` carries `listCommittees` (a catalog endpoint) to respect FE-09's file scope; FE-10 should move it to `api/catalog.api.js` when it adds the category calls.
- FE-09: row action controls are compact text buttons (matching the Page 6 wireframe), not 44px controls; only primary CTAs use the shared 44px `Button`.
- FE-02: `/tickets/:ticketId` is still the FE-04 `ComingSoon` stub, so the post-submit success banner is only carried in router state (`location.state.flash = { variant: 'success', message: 'Grievance GRV-… submitted successfully.' }`); FE-04 must render it.
- FE-02: the Page 2 wireframe offers "row click / `>` link"; only the `>` View link is implemented because the shared `DataTable` primitive has no row-click contract and was outside FE-02's file scope.
- FE-03: urgent priority is signalled with crimson text on the Priority cell only; the shared `DataTable` (FE-00) exposes no row-level class hook, so a whole-row accent would require changing a primitive outside FE-03's file scope.
- FE-02/FE-03 merge: `api/tickets.api.js` and `api/catalog.api.js` were shared surfaces. The wave 3c coordinator unified the ticket API on FE-02's names (`list`, `summary`, `create`, `get`) and updated FE-03's page/tests; `catalog.api.js` exports both `categories` and `listCommittees`. `admin.api.js` still duplicates `listCommittees` from FE-09 until FE-10.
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

---

## 10. Non-negotiable guardrails (quick card)
- **No** OAuth/SSO/OTP/email/SMS/demo data. **No** `fullName`, `canSubmitTickets`, old committee codes (`ACAD_EXAM`, …).
- Complainant masking for `COMMITTEE_STUDENT` (D-19). Internal notes never reach complainants (query-level filter).
- `TicketMessages`, `TicketStatusHistory`, `TicketAssignments`, `AuditLogs` are append-only (D-08).
- ADMIN never reads ticket content (D-12). Audit logs never store free text / password hashes (D-18).
- Backend: import other modules only via their `index.js`. Frontend: axios only in `api/axiosClient.js`; UI rules come from the server `actions` block.
- Frontend: Design Reference Guide first, tokens only, ≤4 nav links, ≤4 KPI cards, ≤6 table columns, 44px primary buttons.
- One ticket = backend **or** frontend, never both.
