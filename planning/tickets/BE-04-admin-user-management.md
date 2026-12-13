# BE-04 — Admin user management
**Side:** Backend · **Blocked by:** BE-03

## Slice outcome
An ADMIN can create, list/search, edit, deactivate/reactivate users and reset passwords; created users can log in and are forced to change their password.

## Read before starting
`state.md` · Addendum D-04, D-12, D-17, D-18, D.1 (`AdminUser`) · Spec `03` §3.2.5, §3.3 Flow A, §3.5 · `01` §1.2

## Contract
`GET /admin/users?q&role&committeeId&isActive&page&limit` (`q` = case-insensitive match on name/email) · `POST /admin/users` · `PATCH /admin/users/:userId` · `POST /admin/users/:userId/reset-password` `{temporaryPassword}` → 204. All `ADMIN` only.
Create body: `{name,email,temporaryPassword,role,designation,department?,institutionalId?,phone?,committeeIds}`.

## Acceptance criteria
- [ ] Create ⇒ `201 AdminUser`, hash stored (never returned), `mustChangePassword:true`, audit `USER_CREATED` (whitelisted state only).
- [ ] Duplicate email (case-insensitive) ⇒ `409 DUPLICATE_EMAIL`.
- [ ] `committeeIds` required+non-empty+existing for committee roles, `[]` otherwise ⇒ else `400 VALIDATION_ERROR`; temp password obeys policy; name regex per D-17.
- [ ] PATCH cannot change `email`; role/committee changes re-validate the rule; audit `USER_UPDATED` with before/after.
- [ ] `isActive:false` ⇒ `tokenVersion+1`, audit `USER_DEACTIVATED`; reactivation audits `USER_REACTIVATED`.
- [ ] Self-deactivation ⇒ `409 USER_SELF_DEACTIVATION_FORBIDDEN`; deactivating/demoting last active admin ⇒ `409 ADMIN_LAST_ACTIVE_PROTECTED`.
- [ ] Reset password ⇒ `mustChangePassword:true`, `tokenVersion+1`, audit `USER_PASSWORD_RESET`; old tokens fail.
- [ ] List filters + pagination `meta` work; non-admin ⇒ `403 RBAC_FORBIDDEN`.
- [ ] Created user can log in (BE-03) and is blocked by the password gate.

## Files touched
`modules/users/{user.service,user.controller,user.routes,user.schemas,user.dto}.js`, `index.js` (add `adminListUsers` etc. only if needed by others — default: none), tests.
