# FE-09 — Admin workspace shell + user management
**Side:** Frontend · **Blocked by:** FE-01, BE-04

## Slice outcome
ADMIN opens the split navy-left / white-right workspace and manages users (search, filter, create, edit, deactivate/reactivate, reset password). The shell registers panels so FE-10/FE-11 add tabs without editing it.

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.1, §4.2, **§4.4 Page 6** wireframe · Addendum D-17, D-26 (routes & panel registry), D.1 (`AdminUser`), D.4 · Spec `03` §3.2.5, §3.5 (user validation)

## Scope
`pages/admin/AdminWorkspace.jsx` (shell; left panel active tab `#1E438A`; renders `<Outlet/>`), `pages/admin/adminPanels.js` (registry: `{path,label,element}` — initially users + stub entries for categories/overview/audit-logs), `pages/admin/panels/UsersPanel.jsx`, `UserFormDialog.jsx`, `ResetPasswordDialog.jsx`, `api/admin.api.js` (users).

## Acceptance criteria
- [ ] `/admin` redirects to `/admin/overview`; left panel lists Overview(System Stats) · User Management · Categories · Audit Logs and highlights the active route; top-nav links match D-26.
- [ ] Users panel: search (name/email, debounced), Role and Active filters, table ≤6 columns (Name, Email, Role, Committees, Status, Actions), pagination; `+ Create User` primary button top-right of panel.
- [ ] Create/Edit dialog implements D-17 rules in UI: committee multi-select required for committee roles and disabled/cleared for others; email read-only on edit; temp password policy hint; server `DUPLICATE_EMAIL` shown on the email field.
- [ ] Deactivate/Reactivate with confirm (destructive button ≥16px from other actions); `USER_SELF_DEACTIVATION_FORBIDDEN` / `ADMIN_LAST_ACTIVE_PROTECTED` shown inline.
- [ ] Reset Password dialog (temp password) with success notice; no password ever displayed back.
- [ ] Non-admin cannot reach `/admin/*` (guard from FE-01 verified).
- [ ] RTL tests: role-dependent committee field, filter→query, error mapping, registry renders stubs.

## Files touched
`frontend/src/pages/admin/*`, `api/admin.api.js`, `App.jsx` (route wiring).
