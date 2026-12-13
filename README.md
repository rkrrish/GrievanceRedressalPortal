# Resolve-with-0 — Grievance Redressal Portal (MERN prototype)

Role-controlled grievance redressal portal for a college: students/faculty submit
grievances, committees triage and resolve them, and admins manage users, categories
and immutable audit logs.

> **Planning pack is the source of truth:** read `planning/state.md` first, then
> `planning/tickets/README.md` and the ticket you are implementing. The binding
> contract is `planning/docs/00-review-and-decisions.md` (the Addendum).

## Repository layout

```text
backend/    Express 4 + Mongoose 8 API (CommonJS) — BE tickets
frontend/   Vite + React SPA — FE tickets (created by FE-00)
planning/   state ledger, binding Addendum, specs, tickets
```

## Backend

### Prerequisites

- Node.js **20+** (developed on Node 22)
- MongoDB 6+ for `npm run dev` / `npm start`. Tests use `mongodb-memory-server`
  and automatically prefer a local `/usr/bin/mongod` binary when present, so no
  database is required to run `npm test`.

### Setup

```bash
cd backend
npm install
cp .env.example .env        # then edit MONGO_URI / JWT_SECRET
npm run dev                 # http://localhost:5000/api/health
```

`src/config/env.js` validates the runtime environment at boot. Missing or invalid
values exit immediately with a readable list (seed-only `ADMIN_*` variables are
validated by the seed script in BE-02, not by the API).

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start with Node's watch mode (port from `PORT`, default 5000) |
| `npm start` | Start the API once |
| `npm run lint` | ESLint (includes the module-boundary rule) |
| `npm run format` | Prettier write |
| `npm test` | Jest + Supertest + in-memory MongoDB (`--runInBand`) |
| `npm run seed:init` | Idempotent seed entry point (implemented in BE-02) |

### Health check

```bash
curl -i http://localhost:5000/api/health
```

```json
{
  "success": true,
  "data": { "status": "ok", "uptime": 1.234 }
}
```

Every response carries `X-Request-Id`. Errors always use the envelope from spec
`03 §3.1`, including the matching `error.requestId`.

### Architecture guardrails (binding)

- Backend modules live in `src/modules/<name>/` and are imported **only** through
  their `index.js`. ESLint's `import/no-restricted-paths` enforces this; modules
  may not import `src/routes/`.
- Controllers stay thin; services never touch `req`/`res`; throw `AppError(code)`
  and let `middlewares/error.js` serialize it.
- No `fullName`, `canSubmitTickets` or legacy committee codes. Field names, enums,
  error codes and DTOs come from Addendum Part D.

## Frontend

The Vite app is scaffolded by ticket FE-00. Until then `frontend/` is an empty
placeholder. The expected dev URL is `http://localhost:5173`, proxying `/api` to
`http://localhost:5000` (see Addendum D-23/D-24).

## API base

`/api/v1` is the versioned API base; the public health probe is `GET /api/health`.
