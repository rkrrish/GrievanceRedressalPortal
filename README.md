# Resolve-with-0 — Grievance Redressal Portal

A role-controlled, auditable **college grievance redressal portal** built as a **MERN prototype**.
Students and faculty raise grievances, departmental committees triage, communicate, assign and
resolve them, and system administrators manage users, categories and immutable audit logs.

The application replaces informal email/paper/walk-in tracking with a structured workflow:
a grievance receives an atomic reference number (`GRV-YYYY-NNNNN`), is routed to one of four
institutional committees, moves through a guarded status machine, supports public replies and
private committee notes, records a resolution, accepts post-resolution feedback, and can be
reopened within policy.

> **Prototype notice**
> This is a **first working prototype**, not a production system. Only the basic, core features of
> the grievance lifecycle are implemented. Authentication integrations, notifications, SLA/automation,
> multi-tenancy and other production concerns are intentionally out of scope — see
> [Prototype scope & limitations](#8-prototype-scope--limitations).

> **Project status:** all 28 planned tickets are complete; backend and frontend test suites, lint
> and builds were green at sign-off. The evidence is recorded in
> [`docs/ACCEPTANCE_REPORT.md`](docs/ACCEPTANCE_REPORT.md) and
> [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md).

---

## Table of contents

1. [Project overview](#1-project-overview)
2. [Features and functionality](#2-features-and-functionality)
3. [Technologies used](#3-technologies-used)
4. [Application architecture](#4-application-architecture)
5. [Setup and installation](#5-setup-and-installation)
6. [Running the application](#6-running-the-application)
7. [How the project was developed](#7-how-the-project-was-developed)
8. [Prototype scope & limitations](#8-prototype-scope--limitations)
9. [Documentation map](#9-documentation-map)

---

## 1. Project overview

### 1.1 What the application does

| Area | Behaviour |
|---|---|
| **Complainants** | Students (`STUDENT`) and faculty/staff (`FACULTY_STAFF`) submit grievances with a subject, description, category, priority and up to three attachments; track their own cases; reply publicly; confirm/close a resolved case; reopen within policy; submit 1–5 star feedback. |
| **Committees** | Committee members see only the tickets belonging to their committee(s). Student members (`COMMITTEE_STUDENT`) see masked complainant identity. Faculty members (`COMMITTEE_FACULTY`) can review, assign, reprioritise, request information, resolve and reopen. Both can post public replies and internal committee-only notes. |
| **Administrators** | `ADMIN` manages user accounts (create, edit, deactivate/reactivate, reset password), manages categories, views aggregate system statistics, and browses/exports immutable audit logs. Admins do **not** read ticket content. |
| **Auditability** | Every meaningful action writes an append-only audit event (status history, assignments, messages and audit logs are immutable at the application layer). |
| **Privacy** | Complainant identity is masked for `COMMITTEE_STUDENT` (only name + designation), internal notes/attachments never reach complainants, and admins receive only metadata/aggregates. |

### 1.2 User roles

| Role code | Display name | Primary responsibilities |
|---|---|---|
| `STUDENT` | Student | Submit and track own grievances, reply, close confirmed resolutions, reopen, give feedback. |
| `FACULTY_STAFF` | Faculty / Staff | Same complainant capabilities as students for institutional/workplace grievances. |
| `COMMITTEE_STUDENT` | Redressal Committee Member (Student) | Review committee tickets, post public/internal messages on assigned cases, request information, move limited workflow states. Cannot resolve/close. Sees masked complainant identity. |
| `COMMITTEE_FACULTY` | Redressal Committee Member (Faculty) | Full committee workflow: assign, reprioritise, post both message types, transition states, resolve, reopen. Sees full complainant profile. |
| `ADMIN` | System Administrator / Auditor | User and category management, system statistics, audit-log browsing/export. No ticket content access. |

### 1.3 Seeded committees and categories

The seed script creates four committees and one matching category each:

| Committee code | Committee | Category | Default priority |
|---|---|---|---|
| `COMM_ACAD` | Academic & Examination Committee | Academic/Exam | `MEDIUM` |
| `COMM_GEN` | General Grievance Committee | General | `MEDIUM` |
| `COMM_RAG` | Anti-Ragging Committee | Ragging | `URGENT` |
| `COMM_ACC` | Accounts & Finance Committee | Accounts | `MEDIUM` |

### 1.4 Grievance lifecycle

```text
OPEN ──► UNDER_REVIEW ──► ASSIGNED ──► IN_PROGRESS ◄──► WAITING_FOR_INFORMATION
                                        │
                                        ▼
                                     RESOLVED ──► CLOSED
                                        │
                                        └───────► REOPENED ──► IN_PROGRESS / ASSIGNED
```

- `ASSIGNED` is reachable **only** through the assignment operation, never through the generic
  transitions endpoint.
- `CLOSED` is terminal.
- Reopening is allowed for the owning complainant and committee faculty within
  `REOPEN_WINDOW_DAYS` and up to `MAX_REOPENS_ALLOWED` times.
- Expired `RESOLVED` tickets are lazily auto-closed by the system on the next scoped read.
- The backend computes an `actions` block for every ticket detail response; the React UI renders
  only the controls the server says the current user may use.

---

## 2. Features and functionality

### 2.1 Authentication and access control

- Email + password login with a JWT access token (`HS256`, `Authorization: Bearer <token>`).
- Password hashing with `bcryptjs` (12 salt rounds).
- Forced temporary-password change on first login (`403 AUTH_PASSWORD_CHANGE_REQUIRED` gate).
- Logout revokes tokens via a per-user `tokenVersion` bump; deactivation also revokes access.
- Five-role RBAC plus committee-scope enforcement.
- Account lockout protection: an admin cannot deactivate themselves or the last active admin.
- Login rate limiting (10 attempts / 15 minutes / IP) and a global API rate limiter.
- Generic invalid-credential responses prevent account enumeration.

### 2.2 Grievance submission and complainant experience

- Create a grievance with subject (10–150 chars) and description (20–5000 chars).
- Category-driven committee routing and default priority.
- Priority floor: complainants cannot choose below the category default; Ragging defaults to `URGENT`.
- Atomic ticket numbers generated from a `Counter` collection (`GRV-YYYY-NNNNN`).
- Paginated "Active" and "Resolved" dashboards with KPI cards.
- Detail view with activity timeline, conversation thread, resolution summary and attachments.
- Confirm & Close, policy-governed Reopen, and once-per-ticket 1–5 star feedback.
- Profile editing (phone, department).
- Client-side validation mirroring the server, inline field errors, and safe double-submit handling.

### 2.3 Committee experience

- Committee queue scoped to the member's committee(s), with optional "My Cases" view.
- Server-side status/priority filters and pagination.
- Assignment of active committee members, with an optional note.
- Priority updates.
- Review / start work / request information / resolve transitions.
- Public replies and internal committee-only notes.
- Internal attachments (committee only).
- Merged status + assignment activity timeline.
- Complainant identity masking for `COMMITTEE_STUDENT`.

### 2.4 Admin experience

- Split-panel admin workspace with four panels: Overview, Users, Categories, Audit Logs.
- User management: search/filter/paginate, create all roles with temporary passwords,
  edit, deactivate/reactivate, reset password.
- Category management: create/edit, activate/deactivate. Committees are seed-managed.
- Overview: four KPI cards plus zero-filled per-status/per-priority and per-committee aggregates.
- Audit log browser with action/date filters, read-only table, before/after/metadata details,
  and authenticated CSV/JSON export (10,000-row cap).

### 2.5 Conversations, attachments and feedback

- Ascending, paginated message threads.
- Role matrix for public replies vs internal notes.
- Complainant list queries filter internal notes at the database level.
- A complainant's public reply automatically resumes a `WAITING_FOR_INFORMATION` ticket.
- PDF/JPG/PNG uploads (1–3 files, 5 MB each), validated by magic bytes, stored outside the web root
  under `UPLOAD_DIR/<YYYY>/<MM>/<uuid>.<ext>` and downloaded only through an authenticated route.
- Failed uploads clean up any files written during the request.
- Feedback is owner-only, once per ticket, and survives reopen/re-resolve.

### 2.6 Audit and accountability

- Append-only `AuditLog`, `TicketStatusHistory`, `TicketAssignment` and `TicketMessage` records,
  enforced by a reusable Mongoose immutability plugin (`409 IMMUTABLE_RECORD`).
- Audit events cover authentication, user management, categories, ticket creation, assignment,
  priority changes, status transitions, messages, attachments, feedback, reopen and auto-close.
- State snapshots are redacted against a whitelist; ticket free text, message bodies and passwords
  are never written to audit state.
- CSV export is BOM-prefixed, RFC-4180 compatible and formula-injection safe; JSON export is also
  available.

### 2.7 Frontend experience

- Institutional design system (navy header, dotted canvas, serif headings, white accent cards).
- Shared UI primitives: buttons, cards, KPIs, tables, form fields, alerts, callouts, modals,
  pagination, segmented switches, spinners and status text.
- Role-aware navigation capped at four links, four KPIs and six table columns per screen.
- WCAG-aware focus rings, keyboard-accessible modal focus trap, focus restore and Escape handling.
- Responsive grievance detail workspace (65/35) that collapses on smaller screens.
- Session persistence per tab via `sessionStorage`, with re-validation through `GET /auth/me`.
- Development-only `/__gallery` page showcasing every UI primitive.

---

## 3. Technologies used

### Backend

| Technology | Version / role |
|---|---|
| Node.js | 20+ (developed on Node 22) |
| Express | 4 — HTTP API |
| MongoDB | 6+ — primary datastore |
| Mongoose | 8 — schemas, indexes, immutability hooks |
| Zod | Request validation |
| JSON Web Token (`jsonwebtoken`) | HS256 access tokens |
| bcryptjs | Password hashing (12 rounds) |
| Multer | Multipart attachment upload to local disk |
| Helmet / CORS / express-rate-limit | HTTP hardening |
| Jest + Supertest + `mongodb-memory-server` | Backend unit, integration and E2E tests |
| ESLint + Prettier | Linting, module-boundary rule, formatting |

### Frontend

| Technology | Version / role |
|---|---|
| React | 18 — SPA |
| Vite | 5 — dev server and production build |
| React Router | 6 — routing and route guards |
| Axios | HTTP client with Bearer-token interceptors |
| Lucide React | Icon set |
| CSS Modules + design tokens | Styling |
| Vitest + React Testing Library + jsdom | Component/unit tests |
| ESLint + Prettier | Linting and formatting |

### Storage and tooling

- **MongoDB** collections for users, committees, categories, tickets, counters, status history,
  assignments, messages, attachments and audit logs.
- **Local disk** for attachment bytes (`uploads/`, gitignored, never statically served).
- **Git** with ticket-prefixed commits and per-ticket branches/worktrees during parallel work.

---

## 4. Application architecture

### 4.1 High-level architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                    React 18 SPA (Vite)                      │
│  Role-aware UI · route guards · Axios Bearer interceptor    │
└───────────────────────────┬─────────────────────────────────┘
                            │ REST/JSON · /api/v1
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Express 4 API (Node.js)                  │
│                                                             │
│  requestId → helmet → CORS → rate limit → JSON parser       │
│  → authenticate (JWT → DB user → active → tokenVersion      │
│    → forced-password-change gate)                           │
│  → requireRole / ticket policy → Zod validation             │
│  → controller → service → Mongoose writes + audit           │
│  → success/error envelope                                   │
└───────────────┬─────────────────────────────┬───────────────┘
                │                             │
                ▼                             ▼
┌───────────────────────────────┐ ┌───────────────────────────┐
│ MongoDB 6+                    │ │ Local disk storage        │
│ 10 collections · Mongoose ODM │ │ uploads/<YYYY>/<MM>/…     │
│ append-only history/audit     │ │ authenticated download    │
└───────────────────────────────┘ └───────────────────────────┘
```

All API responses carry `X-Request-Id`. Successful responses use
`{ success: true, data, meta? }`; errors use
`{ success: false, error: { code, message, details?, requestId } }` and never include a stack trace.

### 4.2 Repository structure

```text
.
├── backend/                 Express + Mongoose API (CommonJS)
│   ├── src/
│   │   ├── app.js           Express assembly
│   │   ├── server.js        HTTP entry point (connects MongoDB first)
│   │   ├── config/          validated env, DB connection
│   │   ├── constants/       roles, ticket statuses/FSM, priorities, error codes, audit actions
│   │   ├── middlewares/     requestId, auth, RBAC, validation, rate limit, notFound, error
│   │   ├── shared/          AppError, asyncHandler, response/pagination, logger, password,
│   │   │                    immutability plugin
│   │   ├── modules/         audit, users, auth, catalog, tickets, conversations, reporting
│   │   ├── routes/v1/       mounts every module router
│   │   └── scripts/         idempotent seed
│   └── tests/               unit, integration, e2e, helpers
├── frontend/                Vite + React SPA
│   └── src/
│       ├── api/             axios client + resource wrappers
│       ├── context/         auth/session context
│       ├── constants/       roles, statuses, nav, audit actions
│       ├── hooks/           paginated query, ticket data
│       ├── utils/           date (IST), role home, password policy, blob download
│       ├── components/      layout, ui primitives, ticket surfaces
│       ├── pages/           auth, complainant, committee, shared detail, profile, admin, dev
│       ├── styles/          design tokens + global styles
│       └── tests/           Vitest/RTL suites
├── planning/                requirements, specs, decisions, tickets and project ledger
│   ├── docs/                binding Addendum + specs 00–05
│   ├── tickets/             28 ticket files + universal rules
│   ├── state.md             live project ledger (status, notes, interfaces)
│   └── IMPLEMENTATION_PLAN.md
└── docs/                    acceptance report, manual test report, API examples
```

### 4.3 Backend architecture

The backend is organised as **few deep feature modules** rather than layers. Code outside a module
may import it only through `modules/<name>/index.js`; this rule is enforced by ESLint.

| Module | Owns | Public surface (summary) |
|---|---|---|
| `audit` | `AuditLog`, redaction whitelist, query/export | `record`, `query`, `streamForExport`, `exportLogs`, admin router |
| `users` | `User`, profile, admin user management, member lookups | lookup/create/update/password helpers, DTOs, `router`, `adminRouter` |
| `auth` | Login/logout/change-password/me, JWT logic | `router`, `authenticate`, `requireRole`, `verifyAccessToken` |
| `catalog` | `Committee`, `Category` | catalog router, `resolveCategoryForTicket`, `getCommitteeRefs` |
| `tickets` | Ticket models, FSM, policy, visibility/masking, history, assignments, feedback, auto-close | `router`, service functions, DTOs, `getPolicy`, `autoCloseExpired` |
| `conversations` | Messages, attachments, disk storage, magic-byte checks | message/attachment router and services |
| `reporting` | Admin aggregate statistics | admin stats router |

Request pipeline:

```text
requestId → helmet → CORS → global rate limit → JSON
→ authenticate → requireRole / policy → validate(Zod)
→ controller → service → (CAS write → history → audit) → response envelope
→ notFound / error handler (requestId preserved, no stack traces)
```

Design rules:

- Controllers stay thin; services never touch `req`/`res`.
- Errors are thrown as `AppError(code)` and serialised centrally.
- Ticket workflow rules live in one policy module; the API exposes the result as `actions`.
- Status transitions and feedback use compare-and-set updates, so concurrent requests cannot both win.
- Cross-module imports go through `index.js` only.

### 4.4 Data model

| Collection | Purpose |
|---|---|
| `users` | Accounts, roles, committee links, password hash, token version, activation state. |
| `committees` | Four seeded committees. |
| `categories` | Grievance categories, default priority, owning committee. |
| `tickets` | Ticket core, status, priority, assignee, resolution, feedback, reopen count, activity timestamp. |
| `counters` | Atomic per-year ticket sequence. |
| `ticketstatushistories` | Append-only status-change history. |
| `ticketassignments` | Append-only assignment history. |
| `ticketmessages` | Append-only public/internal messages. |
| `attachments` | Attachment metadata; file bytes stay on disk. |
| `auditlogs` | Append-only audit events with redacted state snapshots. |

### 4.5 Frontend architecture

- `App.jsx` owns the route table, role guards and the dev-only gallery.
- `ProtectedRoute` handles unauthenticated redirects (with return-to), forced password changes and
  wrong-role redirects.
- `AuthContext` keeps the session in `sessionStorage` and exposes login/logout/profile operations.
- `axiosClient.js` is the only file importing Axios; pages use resource wrappers under `src/api/`.
- Every authenticated page shares the institutional shell (header, role nav, footer).
- `GrievanceDetailPage` exposes `ConversationSlot`, `ActionPanelSlot` and `AttachmentsSlot`, while
  the admin workspace uses a panel registry (`adminPanels.js`).
- All colours, type sizes and measurements come from `src/styles/tokens.css`; no raw hex values
  outside that file. Design-rule tests enforce nav/KPI/table caps, target sizes and accessibility.
- Workflow controls are driven by the server `actions` block, so the client never duplicates
  business rules.

### 4.6 API surface

Base path: `/api/v1`; public health probe: `GET /api/health`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/change-password`, `POST /auth/logout`, `GET /auth/me` |
| Profile | `PATCH /users/me` |
| Admin users | `GET/POST /admin/users`, `PATCH /admin/users/:userId`, `POST /admin/users/:userId/reset-password` |
| Admin audit/stats | `GET /admin/audit-logs`, `GET /admin/audit-logs/export?format=csv\|json`, `GET /admin/stats` |
| Catalog | `GET /committees`, `GET /committees/:committeeId/members`, `GET /categories`, `POST /categories`, `PATCH /categories/:categoryId` |
| Tickets | `POST /tickets`, `GET /tickets`, `GET /tickets/summary`, `GET /tickets/:ticketId`, `GET /tickets/:ticketId/history`, `POST /tickets/:ticketId/transitions`, `POST /tickets/:ticketId/assignments`, `PATCH /tickets/:ticketId/priority`, `POST /tickets/:ticketId/feedback` |
| Conversations | `GET/POST /tickets/:ticketId/messages`, `POST /tickets/:ticketId/attachments`, `GET /attachments/:attachmentId` |

Request/response examples for every endpoint are in [`docs/api-examples.http`](docs/api-examples.http).

### 4.7 Security and privacy design

- JWT access tokens with server-side freshness checks (role/committee changes apply immediately).
- Forced temporary-password change gate; logout/deactivation invalidates existing tokens.
- Passwords stored only as bcrypt hashes; secrets come from environment variables.
- Helmet headers, CORS allowlist, request IDs and rate limiting.
- Uploads are non-public, MIME- and magic-byte-validated, size-limited and downloaded only after
  authentication, ticket-access and internal-note checks.
- Complainant masking is applied in the DTO layer; admins never receive ticket text.
- Audit state uses a whitelist, so free text and credentials cannot leak into logs.
- Immutability plugin blocks update/delete/save paths on append-only models.

---

## 5. Setup and installation

### 5.1 Prerequisites

| Requirement | Notes |
|---|---|
| **Node.js 20+** | Developed on Node 22. |
| **npm 9+** | Ships with modern Node. |
| **MongoDB 6+** | Required for `npm run dev`, `npm start` and `npm run seed:init`. Tests use an in-memory MongoDB and do not need a running database. |
| **Git** | To clone the repository. |

A local MongoDB can be a service, a container, or a locally installed `mongod`. If
`mongodb-memory-server` finds a system `mongod`, it prefers that binary during tests.

### 5.2 Clone the project

```bash
git clone <repository-url>
cd  
```

### 5.3 Backend installation

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env` and set at minimum:

```env
MONGO_URI=mongodb://localhost:27017/grievance_redressal_db
JWT_SECRET=<at-least-32-random-characters>
ADMIN_EMAIL=admin@example.com
ADMIN_INITIAL_PASSWORD=Admin@123
```

Then seed the database and start the API:

```bash
npm run seed:init    # 4 committees, 4 categories, 1 ADMIN (idempotent)
npm run dev          # http://localhost:5000
```

`src/config/env.js` validates runtime environment variables at boot and exits with a readable list
when something is missing or invalid. The `ADMIN_*` values are validated by the seed script only.

#### Backend environment variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development` / `test` / `production` |
| `PORT` | no | `5000` | HTTP port |
| `MONGO_URI` | **yes** | — | MongoDB connection string |
| `JWT_SECRET` | **yes** | — | HS256 signing secret, at least 32 characters |
| `JWT_EXPIRES_IN` | no | `8h` | Access-token lifetime |
| `CORS_ORIGIN` | no | `http://localhost:5173` | Allowed origin(s), comma-separated |
| `UPLOAD_DIR` | no | `./uploads` | Non-public attachment storage root |
| `MAX_FILE_SIZE_BYTES` | no | `5242880` | 5 MB per file |
| `MAX_FILES_PER_UPLOAD` | no | `3` | Files per upload request |
| `REOPEN_WINDOW_DAYS` | no | `7` | Reopen window after resolution |
| `MAX_REOPENS_ALLOWED` | no | `2` | Reopen count cap |
| `LOG_LEVEL` | no | `info` | `debug` / `info` / `warn` / `error` |
| `ADMIN_FULL_NAME` | seed only | `System Administrator` | Initial admin display name |
| `ADMIN_EMAIL` | seed only | — | Initial admin email |
| `ADMIN_INITIAL_PASSWORD` | seed only | — | Initial admin temporary password |
| `RATE_LIMIT_MAX` | no | `300` | Optional global limiter override |
| `RATE_LIMIT_WINDOW_MS` | no | `900000` | Optional global limiter window |

### 5.4 Frontend installation

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env    # optional locally
npm run dev             # http://localhost:5173
```

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` | REST base path used by the Axios client |

The Vite dev server proxies `/api` to `http://localhost:5000`, so the browser makes same-origin
requests during local development.

### 5.5 Database seeding

```bash
cd backend
npm run seed:init
```

The script creates:

- 4 committees (`COMM_ACAD`, `COMM_GEN`, `COMM_RAG`, `COMM_ACC`)
- 4 categories (Academic/Exam, General, Ragging, Accounts)
- 1 administrator account with `mustChangePassword: true`
- one `USER_CREATED` audit event sourced from `seed:init`

It is **idempotent**: later runs do not duplicate committees, categories or the admin account.
Re-running the seed does reset seeded committee/category fields to their seed values (see
limitations).

### 5.6 Test and quality commands

Backend:

```bash
cd backend
npm run lint
npm test                 # Jest + Supertest + in-memory MongoDB
npm run test:coverage    # coverage report in backend/coverage/
```

Frontend:

```bash
cd frontend
npm run lint
npm test                 # Vitest + React Testing Library
npm run build            # production build into frontend/dist/
```

At sign-off: backend **29 suites / 165 tests** and frontend **36 suites / 192 tests** were green,
with lint and a successful Vite production build. `docs/TEST_REPORT.md` records one observed
frontend timing flake that passed on an isolated re-run.

### 5.7 Production build

```bash
cd frontend
npm run build
npm run preview          # serve the built frontend locally
```

The backend starts with `npm start` (no watch mode). Before a real deployment, provide production
values for MongoDB, JWT, CORS, upload storage and administrator seeding, and serve the built
frontend behind the same origin or configure CORS accordingly.

---

## 6. Running the application

### 6.1 Development (two terminals)

**Terminal 1 — API**

```bash
cd backend
npm run seed:init        # first run only
npm run dev
```

Verify:

```bash
curl -i http://localhost:5000/api/health
```

Expected response:

```json
{
  "success": true,
  "data": { "status": "ok", "uptime": 1.234 }
}
```

**Terminal 2 — frontend**

```bash
cd frontend
npm run dev
```

Open <http://localhost:5173>.

### 6.2 First login

1. Sign in with `ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD` from `backend/.env`.
2. The API forces a password change before any other route is usable.
3. After changing the password, the admin lands on `/admin/overview`.
4. Use **Users** to create students, faculty/staff, and committee members. Every new account receives
   a temporary password and must change it on first login.
5. A student or faculty user can then submit a grievance from **New Grievance**.
6. Committee members can review the queue, assign and resolve. The complainant can confirm/close,
   reopen within policy, and submit feedback.

> Change the default seed credentials and use a strong `JWT_SECRET` for anything beyond local
> development. Do not commit `.env` files.

### 6.3 Role home pages

| Role | Landing page |
|---|---|
| `STUDENT`, `FACULTY_STAFF` | `/dashboard` |
| `COMMITTEE_STUDENT`, `COMMITTEE_FACULTY` | `/committee` |
| `ADMIN` | `/admin/overview` |

### 6.4 Useful checks

| Check | Command / URL |
|---|---|
| API health | `GET http://localhost:5000/api/health` |
| Frontend | <http://localhost:5173> |
| Design-system gallery (dev only) | <http://localhost:5173/__gallery> |
| API examples | [`docs/api-examples.http`](docs/api-examples.http) |
| Acceptance sign-off | [`docs/ACCEPTANCE_REPORT.md`](docs/ACCEPTANCE_REPORT.md) |
| Manual test plan | [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) |

---

## 7. How the project was developed

The project followed a deliberate, documentation-first, agentic workflow.

### 7.1 Detailed requirement documentation

Before application code was written, the requirements were captured in a planning pack:

- Product scope, roles, permissions, authentication strategy, storage and environment
  (`planning/docs/specs/01-product-and-architecture.md`).
- Database schema and immutability rules (`02-database-schema.md`).
- API workflows, FSM matrix, validation and error catalogue (`03-api-workflows-and-validation.md`).
- Frontend design reference guide and wireframes (`04-frontend-design-and-wireframes.md`).
- Bootstrap/seed specification (`05-bootstrap-seed-guide.md`).
- A binding review-and-decisions document (the **Addendum**) resolving conflicts in DTO shapes,
  role names, error codes, privacy rules and workflow edge cases.
- A master implementation plan with module boundaries, dependency graph and delivery waves.

### 7.2 Features and functionality definition

The scope was then broken into explicit user-visible capabilities: authentication and forced
password change, complainant submission/tracking, committee dashboards and workflow, assignment and
priority, messaging and internal notes, attachments, feedback/reopen, admin user/category
management, audit logs/exports and system statistics. Each capability was given a concrete
contract: request/response DTOs, acceptance criteria, validation rules and test expectations.

### 7.3 Tickets as independent vertical slices

The work was split into **28 tickets** — 15 backend and 13 frontend:

- **Backend:** `BE-00` … `BE-14`
- **Frontend:** `FE-00` … `FE-12`

Each ticket delivers a working, tested, user-observable capability **within its side** (backend or
frontend), lists its blockers, required reading, scope, acceptance criteria, tests and files touched.
The dependency graph allowed multiple tickets to run in parallel, and a live ledger
(`planning/state.md`) tracked status, completion notes, interface changes, deviations, known issues
and the session log. Tickets were grouped into delivery waves, merged from isolated worktrees, and
only marked `DONE` when lint and tests passed.

### 7.4 Agentic implementation workflow

The whole application was implemented using an **agentic workflow**:

1. Each agent read the project ledger, ticket index and binding Addendum first.
2. It claimed one ticket, read the specified requirement documents, and implemented only that
   ticket's vertical slice.
3. Tests were written alongside the implementation — every acceptance criterion mapped to at least
   one automated test, with backend integration tests and frontend component/route tests.
4. Each ticket finished with `npm run lint && npm test` (plus `npm run build` on the frontend),
   updated acceptance criteria, completion notes and the interface registry.
5. Parallel tickets were merged wave by wave; shared-file conflicts were resolved by keeping both
   capabilities, and the full suites were re-run on the merged branch.
6. Tickets were implemented one by one, in dependency order, with the ledger as the shared memory
   between sessions.

### 7.5 Final integration testing

After all feature tickets were complete:

- **BE-14** added the API verification and hardening pack: an HTTP-only end-to-end master
  checklist, route-guard enumeration, immutability proof for all append-only models, a
  forbidden-identifier consistency sweep, no-stack hardening, a finalized backend README and API
  examples.
- **FE-12** performed the final UX audit and acceptance walkthrough: cross-cutting design-rule
  tests, a modal focus-trap fix, a WCAG-AA contrast fix, a real Firefox keyboard-only browser run
  (admin forced password change, student grievance submission, message posting), and the acceptance
  report.
- The final sign-off verified seed idempotency, forced password change, four-role user creation,
  grievance submission and numbering, masked committee-student visibility, internal-note isolation,
  public replies, resolution, feedback, and immutable audit-log CSV export.

The result is documented in [`docs/ACCEPTANCE_REPORT.md`](docs/ACCEPTANCE_REPORT.md), with a
171-case manual verification plan in [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md).

### 7.6 Delivery waves (historical)

| Wave | Work |
|---|---|
| 0 | Backend walking skeleton (`BE-00`) + frontend design system (`FE-00`) |
| 1 | Audit/immutability → identity/catalog seed → auth/session (`BE-01`–`BE-03`) |
| 2 | Admin users, catalog API, auth UI and guards (`BE-04`, `BE-05`, `FE-01`) |
| 3 | Ticket submission, committee visibility, admin shell, dashboards (`BE-06`, `BE-07`, `FE-09`, `FE-02`, `FE-03`) |
| 4 | Workflow engine, assignment, feedback, messages, attachments, admin audit/stats, detail UI, categories, audit overview (`BE-08`–`BE-13`, `FE-04`, `FE-10`, `FE-11`) |
| 5 | Conversation thread, resolution actions, committee actions, attachments UI (`FE-05`–`FE-08`) |
| 6 | Backend hardening + frontend acceptance audit (`BE-14`, `FE-12`) |

---

## 8. Prototype scope & limitations

### 8.1 First-prototype scope

This repository implements the **basic core** of the grievance redressal workflow:

- Manual account provisioning by an administrator.
- Email/password login with JWT and forced temporary-password change.
- Five role types and committee-scoped access.
- Four seeded committees/categories.
- Grievance submission, routing, assignment, status transitions, replies, internal notes, attachments,
  resolution, feedback, policy-based reopening and lazy auto-close.
- Complainant identity masking for student committee members.
- Immutable audit/history/assignment/message records.
- Admin user/category management, aggregate statistics and audit-log export.
- A responsive role-aware frontend and a reusable design system.

### 8.2 Explicitly out of scope (deferred)

The following are deliberate non-goals for this prototype:

- OAuth/Google/Microsoft, institutional SSO, and college ERP/SIS integration.
- Email, SMS, push notifications and OTP verification.
- Automated routing rules, holiday/business-hour SLA calendars and AI classification.
- Native mobile applications and multi-campus/multi-tenant support.
- Forgot-password self-service (administrators reset passwords instead).

### 8.3 Known prototype limitations

| Limitation | Impact |
|---|---|
| Access token is stored in `sessionStorage` (per tab, JS-readable) | No httpOnly-cookie protection; opening the app in a new tab starts logged out. |
| No database transactions | Writes use compare-and-set plus best-effort history/audit; a failure can leave a committed change without its audit row. |
| Immutability is enforced at the Mongoose/app layer | A raw database driver can bypass it. Attachments are not immutable. |
| Committees are seed-managed | There is no committee create/edit UI or API. |
| Category list/dropdown is capped at 50 with no pagination in the admin panel | More than 50 categories would be hidden. |
| Grievance creation is two-step (ticket, then attachments) | If attachment upload fails, the ticket still exists and the user must retry from the detail page. |
| No realtime or polling | Pages update only on reload/action; auto-close runs lazily on scoped reads (max 50 per call). |
| Wrong-role and unknown URLs silently redirect to the role home | There is no dedicated 404/denied page. |
| Single-process in-memory rate limiters | Limits reset on restart and are not shared across processes. |
| Audit export is capped at 10,000 rows | Large exports are truncated and flagged with `X-Export-Truncated`. |
| `multer@1.x` and `uuid@9` deprecation advisories | Dependency upgrades are deferred to production hardening. |
| Backend and frontend are separate dev servers | There is no Docker/Compose or one-command orchestration in the prototype. |
| Test harness uses in-memory MongoDB | No production database migration/backup tooling is included. |

> In short: **the first prototype intentionally implements only basic functionality.** It is
> suitable for demonstrating the end-to-end workflow, not for handling real institutional data
> without the hardening work listed above.

---

## 9. Documentation map

| Document | What it contains |
|---|---|
| [`planning/state.md`](planning/state.md) | Live project ledger: ticket status, completion notes, interfaces, deviations, known issues, session log. |
| [`planning/IMPLEMENTATION_PLAN.md`](planning/IMPLEMENTATION_PLAN.md) | Architecture summary, module map, dependency graph, waves, conventions and risks. |
| [`planning/docs/00-review-and-decisions.md`](planning/docs/00-review-and-decisions.md) | Binding Addendum: decisions, DTO/API contract, error codes. |
| [`planning/docs/specs/`](planning/docs/specs/) | Product/architecture, database, API/workflow, frontend design and seed specifications. |
| [`planning/tickets/`](planning/tickets/) | All 28 ticket files and the universal ticket rules. |
| [`backend/README.md`](backend/README.md) | Backend-specific setup, scripts, API surface, folder map and testing notes. |
| [`frontend/README.md`](frontend/README.md) | Frontend-specific setup, scripts, folder map, design rules and Axios extension points. |
| [`docs/ACCEPTANCE_REPORT.md`](docs/ACCEPTANCE_REPORT.md) | Final acceptance evidence and master-checklist results. |
| [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) | Detailed manual test plan (setup, UI, API and database cases). |
| [`docs/api-examples.http`](docs/api-examples.http) | Ready-to-run request examples for every endpoint. |

---

*Resolve-with-0 — Grievance Redressal Portal. MERN prototype built with a documentation-first,
ticket-by-ticket agentic workflow.*
