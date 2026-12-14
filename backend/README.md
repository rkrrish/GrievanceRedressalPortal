# Backend — Resolve-with-0 Grievance Redressal Portal

Express 4 + Mongoose 8 REST API (CommonJS) for the Grievance Redressal Portal
MERN prototype. The binding contract is the planning Addendum
(`planning/docs/00-review-and-decisions.md`, Part D).

## Requirements

- **Node.js 20+** (developed on Node 22)
- **MongoDB 6+** for `npm run dev`, `npm start` and `npm run seed:init`.
  Tests do **not** need a database: they use `mongodb-memory-server` and prefer
  a local `mongod` binary when one is installed.

## Quick start (fresh clone)

```bash
git clone <repository-url> resolve-with-0
cd resolve-with-0/backend
npm install
cp .env.example .env          # then edit MONGO_URI and JWT_SECRET
npm run seed:init            # 4 committees, 4 categories, 1 ADMIN (idempotent)
npm run dev                  # http://localhost:5000/api/health
```

The first ADMIN login uses `ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD` from
`.env`; the API forces a password change before any other route is usable
(`403 AUTH_PASSWORD_CHANGE_REQUIRED`).

Run the frontend separately from `../frontend` (`npm install && npm run dev`,
http://localhost:5173) — its Vite proxy forwards `/api` to this server.

## Environment variables

Copy `.env.example` to `.env`. `src/config/env.js` validates the runtime set at
boot (fail fast with a readable list); the `ADMIN_*` values are only validated
by the seed script.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development` \| `test` \| `production` |
| `PORT` | no | `5000` | HTTP port |
| `MONGO_URI` | **yes** | — | `mongodb://` or `mongodb+srv://` connection string |
| `JWT_SECRET` | **yes** | — | HS256 signing secret, **at least 32 characters** |
| `JWT_EXPIRES_IN` | no | `8h` | Access-token lifetime |
| `CORS_ORIGIN` | no | `http://localhost:5173` | Allowed origin(s), comma-separated |
| `UPLOAD_DIR` | no | `./uploads` | Non-public attachment storage root |
| `MAX_FILE_SIZE_BYTES` | no | `5242880` | 5 MB per uploaded file |
| `MAX_FILES_PER_UPLOAD` | no | `3` | 1–3 files per upload request |
| `REOPEN_WINDOW_DAYS` | no | `7` | Reopen window after resolution |
| `MAX_REOPENS_ALLOWED` | no | `2` | Reopen count cap |
| `LOG_LEVEL` | no | `info` | `debug` \| `info` \| `warn` \| `error` |
| `ADMIN_FULL_NAME` | seed only | `System Administrator` | Initial admin display `name` |
| `ADMIN_EMAIL` | seed only | — | Initial admin email |
| `ADMIN_INITIAL_PASSWORD` | seed only | — | Initial admin temporary password |
| `RATE_LIMIT_MAX` | no | `300` | Optional global limiter override (tests/ops) |
| `RATE_LIMIT_WINDOW_MS` | no | `900000` | Optional global limiter window |

`ADMIN_FULL_NAME` keeps its historical env name but maps to the canonical
`name` field (ADD D-04).

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start with Node watch mode |
| `npm start` | Start the API once |
| `npm run lint` | ESLint, including the module-boundary rule |
| `npm run format` | Prettier write |
| `npm test` | Jest + Supertest against in-memory MongoDB (`--runInBand`) |
| `npm run test:coverage` | Same suite with a coverage report (`coverage/`) |
| `npm run seed:init` | Idempotent bootstrap: committees, categories, initial admin |

## API surface

Base path `/api/v1`; the public health probe is `GET /api/health`. Every
response carries `X-Request-Id`; errors always use the spec 03 §3.1 envelope
(`{ success:false, error:{ code, message, details?, requestId } }`) and never
include a stack trace.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/change-password`, `POST /auth/logout`, `GET /auth/me` |
| Profile | `PATCH /users/me` |
| Admin users | `GET/POST /admin/users`, `PATCH /admin/users/:userId`, `POST /admin/users/:userId/reset-password` |
| Admin audit/stats | `GET /admin/audit-logs`, `GET /admin/audit-logs/export?format=csv\|json`, `GET /admin/stats` |
| Catalog | `GET /committees`, `GET /committees/:committeeId/members`, `GET /categories`, `POST /categories`, `PATCH /categories/:categoryId` |
| Tickets | `POST /tickets`, `GET /tickets`, `GET /tickets/summary`, `GET /tickets/:ticketId`, `GET /tickets/:ticketId/history`, `POST /tickets/:ticketId/assignments`, `PATCH /tickets/:ticketId/priority`, `POST /tickets/:ticketId/transitions`, `POST /tickets/:ticketId/feedback` |
| Conversations | `GET/POST /tickets/:ticketId/messages`, `POST /tickets/:ticketId/attachments`, `GET /attachments/:attachmentId` |

Request/response examples for every endpoint live in
[`../docs/api-examples.http`](../docs/api-examples.http).

### Interactive API documentation (Swagger UI)

The API ships an OpenAPI 3.0 contract and a Swagger UI:

- **Swagger UI:** <http://localhost:5000/api/docs/>
- **Raw OpenAPI JSON:** <http://localhost:5000/api/docs/openapi.json>
- **In Docker Compose:** <http://localhost:8080/api/docs/> (nginx proxies `/api`) or
  <http://localhost:5000/api/docs/> (backend port)

The document is hand-maintained in [`src/docs/openapi.js`](src/docs/openapi.js), and the UI/router
lives in [`src/docs/index.js`](src/docs/index.js). Role, ticket-status, priority and audit-action
enums are imported from the runtime constants, so the contract stays aligned with the backend.

To call protected endpoints from the UI:

1. Expand **Auth → POST /auth/login** and execute it with a seeded account.
2. Copy `data.accessToken` from the response.
3. Click **Authorize** and paste the token (without the `Bearer ` prefix).
4. Execute any other endpoint; Swagger UI attaches the bearer token automatically.

Accounts with `mustChangePassword: true` must use **POST /auth/change-password** first and copy the
new token. The docs are intentionally public in this prototype; in a production deployment, gate
`/api/docs` behind admin authentication or disable it at the reverse proxy.

Run the docs smoke tests with `npm run test:docs`.

## Folder map

```text
backend/
  src/
    app.js                     Express assembly (requestId → helmet → cors → docs → rate limit → JSON → routers → 404 → error)
    server.js                  HTTP entry point (connects MongoDB first)
    docs/                      OpenAPI 3.0 contract + Swagger UI router (/api/docs)
    config/                    env.js (Zod-validated env), db.js (connect/disconnect)
    constants/                 roles, ticket status + FSM matrix, error codes, audit actions
    middlewares/               requestId, auth (JWT + password gate), rbac, validate, rateLimit, notFound, error
    shared/                    AppError, asyncHandler, response envelopes, pagination,
                               password policy, logger, enforceImmutability
    modules/
      audit/                   append-only AuditLog + query/export + admin routes
      users/                   identity, profile, admin user management
      auth/                    login/logout/change-password/me + token logic
      catalog/                 committees + categories
      tickets/                 THE deep module: FSM, policy, visibility, DTOs, history, assignments, feedback
      conversations/           messages + attachments (disk storage, magic bytes)
      reporting/               admin system stats
    routes/v1/index.js         mounts every module router (no business logic)
    scripts/seedInit.js        idempotent database bootstrap
  tests/
    unit/                      pure logic + boundary checks
    integration/               Jest + Supertest per ticket
    e2e/                       BE-14 master-checklist, route-guard, immutability and consistency proofs
    helpers/                   in-memory DB, auth sessions, ticket factory
```

Architecture rules enforced by ESLint: code outside a module imports it only
through `modules/<name>/index.js`; modules never import `src/routes/`.
Controllers are thin, services never touch `req`/`res`, and errors are thrown
as `AppError(code)` for the central error middleware to serialize.

## Testing

```bash
cd backend
npm run lint
npm test                 # 29 suites / 165 tests: unit + integration + e2e
npm run test:coverage    # writes coverage/ (informational target: 80% on module services)
```

The test harness starts an in-memory MongoDB per suite, so no running database
is required. If a system `mongod` with a different version is used, a harmless
"Possible version conflict / Using SystemBinary" warning may appear; set
`MONGOMS_SYSTEM_BINARY` (and `MONGOMS_VERSION`) to silence it.

`tests/e2e/checklist.e2e.test.js` is the BE-14 master-checklist scenario:
seed ×2 → admin forced password change → four role users → Academic/Exam
grievance → masked committee-student view → assignment, internal note,
public reply, resolution → feedback → audit CSV export. All of it runs through
the real HTTP API from an empty database.

## Uploads & security notes

- Attachments are stored under `UPLOAD_DIR/<YYYY>/<MM>/<uuid>.<ext>` (never in
  a static folder) and downloaded only through the authenticated
  `GET /attachments/:attachmentId` route after ticket-access and internal-note
  checks. Magic bytes are validated against the claimed MIME type; every failed
  request removes the files it wrote.
- Helmet, a CORS allowlist, a global rate limiter and a stricter login limiter
  are enabled in `src/app.js` / `modules/auth`.
- Audit logs, status history, assignments and messages are append-only; the
  shared `enforceImmutability` plugin rejects every update/delete path.
