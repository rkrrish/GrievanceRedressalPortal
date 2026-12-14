# BE-02 — Identity & catalog data models + idempotent seed
**Side:** Backend · **Blocked by:** BE-01

## Slice outcome
`npm run seed:init` against an empty DB creates 4 committees, 4 categories and 1 ADMIN (with audit entry); running it again changes nothing. Models for `User`, `Committee`, `Category` exist behind their modules.

## Read before starting
`state.md` · Addendum D-03, D-04, D-07, D-17 (name regex), D-24 · Spec `02` §2.2.1–2.2.3 · **`05` (whole file — with Addendum corrections)** · `01` §1.2.1

## Scope
**In:** `modules/users/user.model.js` (field set exactly per D-04; password policy regex in `shared/password.js` with `hashPassword/comparePassword/assertPasswordPolicy`), `modules/catalog/{committee,category}.model.js`, minimal `index.js` for each module (`users`: `findById`, `findByEmail`, `createUser` — internal use by seed/auth; `catalog`: model-level lookups), `scripts/seedInit.js`.
**Out:** HTTP routes.

## Seed corrections to the reference code in `05` (mandatory)
- Committee `code` values per **D-03**. Use `name` not `fullName`; drop `canSubmitTickets`; `metadata` now valid (D-05). Use `audit.record()` instead of `AuditLog.create`.
- Seed validates only `MONGO_URI, ADMIN_EMAIL, ADMIN_INITIAL_PASSWORD` (not `JWT_SECRET`).
- Call `Model.syncIndexes()` (or `init()`) before upserts so unique indexes exist.
- On error: log, `disconnect()` inside try/catch, exit 1. On success exit 0. Never log the password.
- If a user with `ADMIN_EMAIL` exists but is **not** ADMIN and no ADMIN exists, **abort with exit 1** and an explicit message (don't silently skip).

## Acceptance criteria
- [x] Empty DB → 4 committees (codes per D-03), 4 categories with correct `committeeId`/`defaultPriority` (`Ragging`=URGENT), 1 ADMIN (`mustChangePassword:true`, `tokenVersion:0`, `passwordHash` bcrypt-12, `designation:'System Administrator'`, `committeeIds:[]`), 1 `USER_CREATED` audit row with `metadata.source:'seed:init'`.
- [x] Second run ⇒ counts unchanged, exit 0, logs "Admin account already exists. Skipping creation."
- [x] Missing/weak env ⇒ exit 1 with message, DB untouched.
- [x] `User.passwordHash` is `select:false`; `email` unique + lowercase; schema warns of no duplicate indexes.
- [x] Integration test runs the seed function (export `runSeed()` for tests; `require.main===module` guard) twice against memory Mongo.

## Files touched
`modules/users/*`, `modules/catalog/*`, `shared/password.js`, `scripts/seedInit.js`, `package.json` script, tests, `.env.example` (ADMIN_*).

## Handoff
Registry: `users` + `catalog` internal interfaces; password helper API.
