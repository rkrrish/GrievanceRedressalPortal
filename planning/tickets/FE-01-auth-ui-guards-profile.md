# FE-01 — Auth UI, route guards & profile
**Side:** Frontend · **Blocked by:** FE-00, BE-03

## Slice outcome
A user signs in, is redirected by role (and forced to `/change-password` when required), navigates with a role-correct nav bar, can log out from anywhere, and edits their profile. All later pages mount inside the guarded router.

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.3.2 (global frame, role nav), §4.4 **Page 1** wireframe (+ Behavior note), §4.2 · Addendum D-16, D-26, D.1 (`AuthUser`), D.4 · Spec `03` §3.2.1 · `00` §3 step 12

## Scope
`context/AuthContext.jsx` (user, token, role, `mustChangePassword`, `login`, `logout`, `refreshUser`; token in `sessionStorage`), `api/auth.api.js`, `api/axiosClient.js` (Bearer injection; on `401` (any code except `AUTH_INVALID_CREDENTIALS` **on the login call**) ⇒ clear session + redirect `/login`; on `403 AUTH_PASSWORD_CHANGE_REQUIRED` ⇒ `/change-password`), `components/layout/ProtectedRoute.jsx` (props: `roles?`), `pages/auth/{LoginPage,ChangePasswordPage}.jsx`, `pages/profile/ProfilePage.jsx` (phone, department editable; others read-only), router in `App.jsx` with placeholder pages for routes owned by later tickets (`/dashboard`, `/committee`, `/committee/assigned`, `/tickets/new`, `/tickets/:ticketId`, `/admin/*`) each a clearly marked "Coming in FE-xx" stub.

## Acceptance criteria
- [ ] Login card matches Page 1 wireframe (4px blue bar, serif "Sign In", one-line subtitle, 44px fields, full-width 44px navy button, inline error alert for 401).
- [ ] Successful login routes to role home (D-26); `mustChangePassword` ⇒ `/change-password` and **all nav links disabled**, Logout still works.
- [ ] Change-password form (current/new/confirm) with client rules from `03 §3.5`; wrong current shows inline error (does **not** log out); success stores new token and goes to role home.
- [ ] Wrong role on a route ⇒ redirect to own home; unauthenticated ⇒ `/login` (with return-to).
- [ ] Nav bar shows exactly the D-26 links per role (≤4), active link highlighted; header shows user name linking to `/profile` and a Logout button (top-right).
- [ ] 401 anywhere (expired/revoked) clears session and redirects; page reload keeps session (sessionStorage) and re-validates via `GET /auth/me`.
- [ ] Profile page updates phone/department via `PATCH /users/me` with success/error feedback.
- [ ] RTL tests: guard redirects (unauth, wrong role, mustChange), login error rendering, nav items per role, interceptor behaviour (mock axios).

## Files touched
`frontend/src/{api,context,components/layout,pages/auth,pages/profile,App.jsx}`.
