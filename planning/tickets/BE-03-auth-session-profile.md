# BE-03 — Auth, session & profile
**Side:** Backend · **Blocked by:** BE-02

## Slice outcome
A provisioned user can log in, is forced to change a temporary password, can log out (token revoked), read and update their profile. The auth/RBAC middleware used by every later route exists.

## Read before starting
`state.md` · Addendum D-12, D-16, D.1 (`AuthUser`), D.4 · Spec `01` §1.3.3 · `03` §3.2.1, §3.3 Flow A, §3.5 (password/email rules), §3.6 (auth codes)

## Scope
**In:** `modules/auth/` (login, change-password, logout, me, token sign/verify), `PATCH /users/me` (in `users` module; only `phone`, `department`), `middlewares/auth.js` (`authenticate`: D-16 order), `middlewares/rbac.js` (`requireRole(...roles)`, no committee logic yet), login rate limiter (10/15 min/IP), audit events `AUTH_LOGIN_SUCCESS/FAILED`, `AUTH_LOGOUT`, `AUTH_PASSWORD_CHANGED`, `USER_UPDATED` (metadata `{self:true}`).
**Out:** user creation by admin (BE-04).

## Contract
`POST /auth/login` `{email,password}` → `{accessToken, expiresIn, user: AuthUser}`
`POST /auth/change-password` `{currentPassword,newPassword}` → new `{accessToken, expiresIn, user}`; sets `mustChangePassword:false`, `tokenVersion+1`
`POST /auth/logout` → `204`; `tokenVersion+1`
`GET /auth/me` → `AuthUser`
`PATCH /users/me` `{phone?,department?}` → `AuthUser`
`authenticate` attaches `req.user` (fresh DB doc, no `passwordHash`). Exposed in `modules/auth/index.js`: `authenticate`, `requireRole`.

## Acceptance criteria
- [x] Valid login → 200 + token (HS256, payload `{sub,role,tokenVersion}`, expiry from env); updates `lastLoginAt`.
- [x] Unknown email and wrong password produce the **identical** `401 AUTH_INVALID_CREDENTIALS`; deactivated user with correct password ⇒ `403 AUTH_ACCOUNT_DEACTIVATED`.
- [x] 11th login attempt in window ⇒ `429 RATE_LIMIT_EXCEEDED`.
- [x] Missing/malformed header ⇒ `401 AUTH_TOKEN_MISSING`; bad signature, expiry, or `tokenVersion` mismatch ⇒ `401 AUTH_TOKEN_EXPIRED`.
- [x] `mustChangePassword:true` ⇒ every protected route except `/auth/me`, `/auth/change-password`, `/auth/logout` returns `403 AUTH_PASSWORD_CHANGE_REQUIRED` (test with a dummy protected route).
- [x] Change-password: wrong current ⇒ `400 AUTH_CURRENT_PASSWORD_INCORRECT`; weak/same password ⇒ `400 VALIDATION_ERROR`; success invalidates the old token and returns a working new one.
- [x] Logout then reuse of the same token ⇒ `401 AUTH_TOKEN_EXPIRED`. Deactivating a user in DB blocks their next request with `403 AUTH_ACCOUNT_DEACTIVATED`.
- [x] `req.user.role/committeeIds` come from DB: changing role in DB takes effect without re-login.
- [x] `PATCH /users/me` rejects `role/email/isActive` (VALIDATION_ERROR, `strict()` schema).
- [x] `requireRole` ⇒ `403 RBAC_FORBIDDEN` for wrong role.
- [x] Audit rows written for each event; failed login row has `actorId:null`, no password stored.

## Files touched
`modules/auth/*`, `modules/users/*` (add `updateSelf`, `bumpTokenVersion`, `setPassword`), `middlewares/{auth,rbac,rateLimit}.js`, `routes/v1/index.js`, tests.

## Handoff
Registry: `authenticate`, `requireRole`, `users` additions, test helper `loginAs(role)`.
