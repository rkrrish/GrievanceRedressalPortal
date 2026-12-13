# BE-00 — Backend scaffolding & walking skeleton
**Side:** Backend · **Blocked by:** none

## Slice outcome
`cd backend && npm run dev` starts an Express API where `GET /api/health` works end-to-end through the real middleware chain (request-id → helmet/cors → rate-limit → JSON parse → router → not-found → error handler) with the **final error envelope**, validation wrapper, and test harness. Every later ticket plugs into this skeleton.

## Read before starting
- `state.md` · `tickets/README.md`
- Addendum: D-02, D-07, D-10, D-16 (rate limits), D-24, Part D.4
- Spec `01` §1.3.2 (structure — **overridden by D-10**), §1.3.5 (env) · `03` §3.1 (envelopes), §3.6 (error catalog)

## Scope
**In:** repo root (`/backend`, `/frontend` placeholder untouched, root `README.md` with run steps, `.gitignore`), `package.json` + scripts, ESLint/Prettier (incl. **module-boundary rule**), `config/env.js` (Zod), `config/db.js`, constants (`roles`, `ticketStatus` enums + empty FSM map placeholder, `errorCodes` = full catalog 03 §3.6 + D.4, `auditActions` per D.5), `shared/` (`AppError` + subclasses, `asyncHandler`, `response.ok/paginated`, `pagination` parser, `logger`), middlewares (`requestId`, `validate`, `notFound`, `error`, `rateLimit` global), `app.js`, `server.js`, `routes/v1/index.js`, `GET /api/health`, Jest harness with mongodb-memory-server helper (`tests/helpers/`).
**Out:** any model, auth, or business endpoint.

## Public interface (create now, used by all tickets)
- `AppError(httpStatus, code, message, details?)`; `asyncHandler(fn)`; `ok(res, data, meta?, status=200)`.
- `validate({ body?, query?, params? })` → Zod; failures ⇒ `400 VALIDATION_ERROR` with `details:[{field,message}]`; invalid JSON ⇒ `400 MALFORMED_JSON`.
- `parsePagination(query)` → `{page,limit,skip}` (D-25).
- Error middleware maps: `AppError`, Zod, `MulterError` (`LIMIT_FILE_SIZE`/`LIMIT_FILE_COUNT`→413 `FILE_SIZE_EXCEEDED`, unexpected→400), Mongoose `CastError`/`ValidationError`→400 `VALIDATION_ERROR`, duplicate-key `11000`→409, unknown→500 `INTERNAL_SERVER_ERROR` (no stack in production). Always includes `requestId`.
- ESLint `no-restricted-paths`: files outside `src/modules/<m>/` may import only `src/modules/<m>/index.js`; modules may not import `routes/`.
- npm scripts: `dev`, `start`, `lint`, `format`, `test`, `seed:init` (points at the not-yet-existing script path).

## Acceptance criteria
- [x] `GET /api/health` → `200 {success:true,data:{status:"ok",uptime:<n>}}`, includes `X-Request-Id` header.
- [x] Unknown route → `404 ROUTE_NOT_FOUND` in error envelope with `requestId`.
- [x] Malformed JSON body → `400 MALFORMED_JSON`; a validated dummy route test proves `VALIDATION_ERROR` with `details[]`.
- [x] Thrown `AppError` and an unexpected `Error` map to correct envelopes; production mode hides stack.
- [x] `config/env.js` exits with a clear message when a required var is missing/invalid; `.env.example` lists every D-24 var.
- [x] Helmet headers present; CORS limited to `CORS_ORIGIN`; global limiter returns `429 RATE_LIMIT_EXCEEDED` envelope (test with low limit via env override).
- [x] Lint fails when a file imports `modules/x/x.service.js` from outside module `x` (add a fixture test or documented manual proof).
- [x] `npm test` runs with in-memory Mongo; `npm run lint` clean.

## Files touched
All new under `backend/`. Root `README.md`, `.gitignore`.

## Handoff
Record in `state.md`: scripts available, test-helper API, final folder tree.
