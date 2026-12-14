# Test Report — Resolve-with-0 Grievance Redressal Portal (MERN prototype)

**Status:** DRAFT for your verification — review the cases, then execute on your side.
**How to use:** For each case, follow *Steps*, check against *Expected*, then fill in **Result** (`Pass` / `Fail` / `Blocked`) and **Notes**. Cases marked 🔁 should be re-run after a fix.

**Sources checked for this report:** `planning/state.md`, specs 00/01 + Addendum contract, all backend routes/services/policies, frontend routes/pages, `docs/ACCEPTANCE_REPORT.md`, `docs/api-examples.http`, plus live runs on this machine (2026-12-14, details in §0.1).

---

## 0. Project snapshot

- **Stack:** Backend Express 4 + Mongoose 8 (CommonJS, Node 20+), MongoDB 6+; Frontend Vite + React 18 SPA (`http://localhost:5173`, proxies `/api` → `http://localhost:5000`).
- **Roles (5):** `STUDENT`, `FACULTY_STAFF` (complainants), `COMMITTEE_STUDENT`, `COMMITTEE_FACULTY`, `ADMIN`.
- **Committees (4, seeded):** `COMM_ACAD` (Academic/Exam, MEDIUM), `COMM_GEN` (General, MEDIUM), `COMM_RAG` (Ragging, URGENT), `COMM_ACC` (Accounts, MEDIUM).
- **Ticket lifecycle:** `OPEN → UNDER_REVIEW → ASSIGNED → IN_PROGRESS ↔ WAITING_FOR_INFORMATION → RESOLVED → {CLOSED | REOPENED}`; `CLOSED` is terminal. `ASSIGNED` is reachable **only** via assignment, never via the transitions endpoint.
- **Key rules:** complainant identity is masked for `COMMITTEE_STUDENT` (name + designation only); internal notes/attachments never reach complainants; `ADMIN` never reads ticket content (metadata + stats only); audit/history/assignment/message records are append-only.
- **API surface:** 30 endpoints (§3). Every JSON response carries `X-Request-Id`; success envelope `{ success:true, data, meta? }`; error envelope `{ success:false, error:{ code, message, details?, requestId } }` — never a stack trace.
- **Existing automation (already green, re-verify in §0.1):** backend Jest/Supertest + in-memory MongoDB (29 suites / 165 tests, incl. BE-14 HTTP E2E checklist); frontend Vitest/RTL (36 suites / 192 tests) + lint + build.

### 0.1 Live verification already done (this machine, 2026-12-14)

| Check | Command | Result |
|---|---|---|
| Backend unit+integration+e2e | `cd backend && npm test` | ✅ 29 suites / 165 tests pass |
| Frontend unit/component | `cd frontend && npm test` | ⚠️ 191/192 pass; 1 timing flake in `adminWorkspace.test.jsx` (passes on isolated re-run — see LIM-13) |
| Working tree | `git status` | `master`, one uncommitted change (`.env.example` seed values) — see note N-1 |

> **Note N-1:** `backend/.env.example` (uncommitted) changed seed defaults to `admin@example.com / Admin@123`, while `docs/api-examples.http` still shows `admin@resolve-with-0.edu / ChangeMe@1234`. Pick one set in your real `.env` before testing (§1) and update the other file so they match.

### 0.2 How to set up your test environment

```bash
# Backend
cd backend && npm install
cp .env.example .env        # set a real MONGO_URI and a JWT_SECRET of 32+ chars; set ADMIN_* (see N-1)
npm run seed:init           # creates 4 committees, 4 categories, 1 ADMIN (idempotent — safe to run twice)
npm run dev                 # http://localhost:5000/api/health  → {success:true,data:{status:"ok",...}}

# Frontend (second terminal)
cd frontend && npm install && npm run dev   # http://localhost:5173
```

**Test users to create as ADMIN (via UI or `POST /admin/users`, each with a temp password you choose):**

| # | User | Role | Committee | Purpose |
|---|---|---|---|---|
| U1 | Asha Rao `asha@…` | STUDENT | — | Complainant A |
| U2 | Dev Patel `dev@…` | STUDENT | — | Complainant B (cross-owner negative tests) |
| U3 | Prof. Meera `meera@…` | FACULTY_STAFF | — | Complainant C |
| U4 | Ravi Kumar `ravi@…` | COMMITTEE_STUDENT | COMM_ACAD | Masked committee member |
| U5 | Dr. Sen `sen@…` | COMMITTEE_FACULTY | COMM_ACAD | Faculty member (assign/priority/resolve) |
| U6 | Prof. Rao `rao@…` | COMMITTEE_FACULTY | COMM_GEN | Faculty of a *different* committee (scope tests) |
| U7 | Sana `sana@…` | COMMITTEE_STUDENT | COMM_ACAD | Second assignee candidate |

**Env knobs worth testing:** `REOPEN_WINDOW_DAYS` (default 7), `MAX_REOPENS_ALLOWED` (default 2), `MAX_FILE_SIZE_BYTES` (5 MB), `MAX_FILES_PER_UPLOAD` (3), `JWT_EXPIRES_IN` (8h), `RATE_LIMIT_MAX`/`RATE_LIMIT_WINDOW_MS` (300/15 min), `LOG_LEVEL`.

**Useful tools:** browser (UI cases), REST Client / Postman with `docs/api-examples.http` (API cases — copy the `accessToken` from the login response into `@token`), `mongosh <db>` (DB cases in §4). Collections: `users, committees, categories, tickets, counters, ticketstatushistories, ticketassignments, ticketmessages, attachments, auditlogs`.

---

## 1. Setup & seed cases

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| SET-01 | Fresh install boots | `npm install` (backend + frontend), create `.env`, `npm run seed:init`, `npm run dev`, `curl /api/health` | Health → `200 {success:true,data:{status:"ok",uptime}}`; every response has `X-Request-Id`; no `X-Powered-By` | | |
| SET-02 | Bad env fails fast | Remove/shorten `JWT_SECRET` (<32 chars) or point `MONGO_URI` at a bad value; start backend | Process exits immediately with a readable list naming the bad variable(s); no partial boot | | |
| SET-03 | Seed creates base data | Run `npm run seed:init` on empty DB | Exactly 4 committees (`COMM_ACAD/GEN/RAG/ACC`), 4 categories (Academic/Exam, General, Ragging/URGENT, Accounts), 1 ADMIN with `mustChangePassword=true`; one `USER_CREATED` audit row with `metadata.source="seed:init"` | | |
| SET-04 🔁 | Seed is idempotent | Run `npm run seed:init` again | Still 4 + 4 + 1 admin (“Admin account already exists. Skipping creation.”); no duplicates | | |
| SET-05 | Seed overwrite semantics ⚠️ | Edit a seeded category in UI (e.g. deactivate “General”), then re-run seed | ⚠️ Seed **resets** seeded committee/category fields to seed values (documented behavior — confirm you accept it; LIM-09) | | |
| SET-06 | Seed email-conflict guard | Pre-create a non-admin user with the `ADMIN_EMAIL` address on an empty DB, then run seed | Seed refuses with a clear error; no admin created | | |

## 2. Major application workflows (UI)

### 2.1 Authentication & session

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| AUTH-UI-01 | Login happy path | Log in as U1 (after password change) | Lands on `/dashboard`; nav = Dashboard / New Grievance / Profile | | |
| AUTH-UI-02 | Wrong password | Login with bad password | Inline “Sign in failed / Invalid email or password” — **not** a redirect | | |
| AUTH-UI-03 | Unknown email | Login with unregistered email | Same generic message as AUTH-UI-02 (no account enumeration) | | |
| AUTH-UI-04 | Forced password change | Log in as a newly created user (temp password) | Redirected to `/change-password`; nav disabled; every other URL (typed directly) bounces back; brand/username links also bounce | | |
| AUTH-UI-05 | Change password validations | Try: wrong current password; new = current; weak new passwords (each missing class: no upper/lower/digit/special, <8, >64); confirm mismatch | Field/form errors per rule; nothing submitted on client-invalid input | | |
| AUTH-UI-06 | Change password success | Valid current + policy-compliant new password | Redirect to role home; old password no longer works; old token rejected by API | | |
| AUTH-UI-07 | Voluntary change | Already-changed user opens `/change-password` directly | Page reachable; same validations apply | | |
| AUTH-UI-08 | Logout | Click Logout (also test during forced change) | Session cleared → `/login`; back-button/page refresh does not restore session; API calls with old token → 401 | | |
| AUTH-UI-09 | Session persistence | Log in, reload page (same tab) | Brief “Checking your session…” then restored | | |
| AUTH-UI-10 | Session is per-tab ⚠️ | Open app in a **new tab** while logged in elsewhere | New tab is logged out (sessionStorage) — confirm acceptable (LIM-01) | | |
| AUTH-UI-11 | Expired/revoked token mid-session | Log in, then from another session change this user's password (admin reset) or logout elsewhere; click around | Next API call 401s → session cleared → `/login` with return-to preserved | | |

### 2.2 Route guards & role homes

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| GUARD-01 | Logged-out access | Open `/dashboard`, `/committee`, `/admin/users`, `/tickets/<id>` logged out | All bounce to `/login`; after login you return to the originally requested page | | |
| GUARD-02 | Wrong-role access | As STUDENT open `/committee`, `/admin/overview`; as COMMITTEE_* open `/dashboard`; as ADMIN open `/dashboard` | Silent redirect to your own role home (no error screen — LIM-04) | | |
| GUARD-03 | Role homes | `/` as each role | STUDENT/FACULTY → `/dashboard`; COMMITTEE_* → `/committee`; ADMIN → `/admin/overview` | | |
| GUARD-04 | Unknown URL | Open `/no-such-page` logged in | Silent redirect to role home | | |
| GUARD-05 | ADMIN profile | As ADMIN, click header username / open `/profile` | Profile page works even though ADMIN nav has no Profile item | | |

### 2.3 Complainant workflow (STUDENT / FACULTY_STAFF)

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| COMP-01 | Dashboard KPIs | With 0 tickets, then after creating tickets in mixed statuses | 4 KPIs: Total; Open/In Review (OPEN+UNDER_REVIEW+ASSIGNED+IN_PROGRESS+REOPENED — WAITING excluded); Awaiting Reply (WAITING only); Resolved (RESOLVED+CLOSED). Values zero-padded (“04”); `–` while loading | | |
| COMP-02 | Dashboard tables | Switch Active/Resolved; paginate with >10 tickets; open a row via `›` | Active = non-terminal set; Resolved = RESOLVED+CLOSED; “Page x of y” Previous/Next; empty texts correct (“No active grievances.” etc.) | | |
| COMP-03 | Submit grievance (no files) | New Grievance: pick Academic/Exam, subject ≥10 chars, description ≥20 chars, submit | Lands on detail page with success flash “Grievance GRV-YYYY-NNNNN submitted successfully.”; status OPEN; committee derived from category | | |
| COMP-04 | Priority floor | (a) Pick Ragging → priority forced URGENT, lower options disabled. (b) Pick Academic/Exam → defaults MEDIUM, LOW disabled. (c) Try submitting Ragging ticket with MEDIUM via API | UI blocks below-default choices; API silently raises below-default to the category default (API-09) | | |
| COMP-05 | Submit validations | Subject 9 chars; description 19 chars; no category; subject 151 chars | Client blocks with per-field errors; counters show `n/150`, `n/5000` | | |
| COMP-06 | Submit with attachments | Attach 1–3 valid PDF/JPG/PNG ≤5 MB, submit | Ticket created, files listed on detail page with name/type/size/uploader/date; downloadable | | |
| COMP-07 | Attachment picker violations | Add 4th file; a >5 MB file; a `.txt`/`.gif`; same file twice | Each rejected with a message; duplicates silently skipped; count stops at 3 | | |
| COMP-08 🔁 | Attachment upload fails after create | Submit with a file that passes UI but fails server (e.g. renamed `.txt` → `.pdf`) | Ticket **still exists**; error flash “Grievance submitted; attachments failed — retry below”; retry from detail succeeds (LIM-06) | | |
| COMP-09 | Flash disappears on refresh ℹ️ | After COMP-03, manually refresh detail page | Flash banner gone (router-state only) — informational | | |
| COMP-10 | Own-ticket detail | Open own ticket | See description, category, status, timeline (“Created as OPEN”), public thread only; **no** internal notes ever | | |
| COMP-11 | Other's ticket | As U2, open/U1's ticket URL directly | “You do not have access…” error card (API 403) | | |
| COMP-12 | Public reply | Post a public message on own open ticket | Message appears in thread with “Complainant” marker; ticket `lastActivityAt` bumps (lists re-sort) | | |
| COMP-13 | Internal note attempt (UI) | Complainant composer has no visibility choice | Only public posting possible; API attempt → 403 `INTERNAL_NOTE_FORBIDDEN` (API-22) | | |
| COMP-14 | Message length | Post empty/whitespace; post >4000 chars | Empty blocked client-side; >4000 allowed to type, error only on submit (server 400) — LIM-08 | | |
| COMP-15 | Waiting-for-info auto-resume | Faculty moves ticket to WAITING_FOR_INFORMATION; complainant posts public reply | Ticket auto-resumes to IN_PROGRESS; thread + timeline show the move | | |
| COMP-16 | Confirm & Close | On RESOLVED ticket, click “Confirm & Close”, confirm modal | Status CLOSED; composer replaced by “Conversation closed”; no further replies/uploads | | |
| COMP-17 | Reopen | On RESOLVED ticket (within window), Reopen with reason <15 chars, then valid reason | Short reason blocked; valid reason → REOPENED, reopen count +1 shown; old resolution summary retained until re-resolved | | |
| COMP-18 🔁 | Reopen policy limits | Reopen after `REOPEN_WINDOW_DAYS` (set env to 0-ish/small for test, or backdate `resolvedAt` in DB); exceed `MAX_REOPENS_ALLOWED` | Server message in dialog (409 `TICKET_REOPEN_POLICY_VIOLATION`); Reopen button disappears once policy fails | | |
| COMP-19 | Feedback | On RESOLVED/CLOSED own ticket: submit without rating; with rating 1 and 5; comment >1000 chars typed | Rating required (keyboard arrows work on stars); comment capped at 1000 by typing; success flips to read-only “Your Rating: x / 5” | | |
| COMP-20 🔁 | Feedback once-only | Submit feedback, then try again (UI + API replay) | Form replaced by read-only block; API replay → 409 `FEEDBACK_ALREADY_SUBMITTED` | | |
| COMP-21 | Feedback survives reopen | Give feedback, reopen, re-resolve | Feedback still attached; cannot submit a second rating | | |
| COMP-22 | Closed ticket lockdown | On CLOSED ticket: try reply, upload, transition via UI | Composer/uploader/transitions gone; API replays → 409 `TICKET_CLOSED` | | |
| COMP-23 | Profile edit | Change phone/department; clear them; try >20-char phone | Saved (“Profile updated.”); empty → cleared; name/email/role/designation/institutionalId read-only; no phone format validation (LIM-08) | | |
| COMP-24 | Double-submit | Rapid double-click Submit on grievance/message/feedback forms | Exactly one request/ticket (buttons disable / in-flight guard) | | |

### 2.4 Committee workflow (COMMITTEE_STUDENT + COMMITTEE_FACULTY)

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| COMM-01 | Queue KPIs & scope | As U5 (COMM_ACAD): view queue | Sees only COMM_ACAD tickets; KPIs: Unassigned; In Progress (ASSIGNED+IN_PROGRESS); Waiting on User; Resolved (**RESOLVED only, CLOSED excluded** — note mismatch LIM-11) | | |
| COMM-02 | Committee switcher | User in 2 committees opens queue | Switcher shown only when >1 committee; preselects first; KPIs follow selected committee | | |
| COMM-03 | Filters | Status select, Priority select, All/My Cases switch, pagination >10 | Filters are server-side; All/My navigates routes; filter change resets to page 1; empty text “No tickets match these filters.” | | |
| COMM-04 | Masking in queue & detail | As U4 (COMMITTEE_STUDENT) view U1's ticket | Complainant shown as `Name (Designation)` only — no email/phone/department/institutionalId anywhere (also check page source/network JSON) | | |
| COMM-05 | Faculty sees full profile | As U5 open same ticket | “Complainant Details” block with email/phone/department/institutionalId (fields present) | | |
| COMM-06 | Assign | As U5 assign to U4 with/without note; assign to self; reassign to U7 | Status → ASSIGNED (from OPEN/UNDER_REVIEW/REOPENED); member list shows name+designation only; timeline gains ASSIGNMENT entry; empty selection blocked | | |
| COMM-07 🔁 | Assign invalid targets | Assign a deactivated member; a member of another committee; a STUDENT; on RESOLVED/CLOSED ticket | 400 `ASSIGNEE_INVALID` / 409 `TICKET_INVALID_TRANSITION`; no state change | | |
| COMM-08 | Priority change | As U5 change priority; try unchanged value; on CLOSED ticket | Update succeeds + timeline/audit; unchanged → button disabled/no-op audit; CLOSED → 409 `TICKET_CLOSED` | | |
| COMM-09 | Student-assignee limits | As U4 (not assignee): try transitions/public reply/upload. Then assign to U4 and retry | Non-assignee: no public-reply/upload/transition controls (API 403). Assignee: may move ASSIGNED→IN_PROGRESS, request info, post public + internal | | |
| COMM-10 | Student cannot resolve | As U4 (assignee) try to resolve (UI has no such button; replay API) | API: 409 from OPEN-stage, 403 `RBAC_FORBIDDEN` once IN_PROGRESS | | |
| COMM-11 | Review / Start work | Faculty: Review (OPEN→UNDER_REVIEW); assignee/faculty Move to In Progress | Buttons follow server `actions` only; direct-invoke buttons show “Updating…” and disable while pending | | |
| COMM-12 | Request info | “Request Info” with reason <15 chars, then valid | Short blocked; valid → WAITING_FOR_INFORMATION with reason in timeline | | |
| COMM-13 | Internal note | Post internal note as U4/U5; check as U1 | Committee sees callout “Internal Note — Committee Only”; complainant thread never contains it (refresh + API check) | | |
| COMM-14 | Public reply | Post public reply as faculty; as student-assignee; as student non-assignee | Visible to complainant; non-assignee student blocked | | |
| COMM-15 | Internal attachment | Upload with “Internal (committee only)” checked | Complainant cannot see or download it (download → 403 `INTERNAL_NOTE_FORBIDDEN`); committee can | | |
| COMM-16 | Resolve | Faculty Resolve with summary <20 chars, then valid ≥20 | Short blocked; valid → RESOLVED; resolution callout shows summary + resolved-by/at; complainant sees it | | |
| COMM-17 | Reopen by faculty | Faculty reopens RESOLVED ticket with reason | → REOPENED within policy; complainant can then act per workflow | | |
| COMM-18 | Cross-committee isolation | As U6 (COMM_GEN) open a COMM_ACAD ticket (URL + queue) | Not in queue; detail → 403 | | |
| COMM-19 | Conversation paging | Create >20 messages; open thread; “Load earlier” repeatedly | Newest 20 first; earlier pages prepend in order; no duplicates/gaps | | |
| COMM-20 | Timeline paging | Generate >50 history entries; “Load more activity” | Chronological merged status+assignment entries, 50/page; SYSTEM actor shown as “System” for auto-close | | |
| COMM-21 | Auto-close (lazy) | Set `REOPEN_WINDOW_DAYS=1`, resolve a ticket, backdate `resolvedAt` (DB) or wait; list/detail/summary as any scoped user | On next scoped read the ticket becomes CLOSED with history actor SYSTEM + `TICKET_AUTO_CLOSED` audit; ≤50 rows/call (create 60 expired → two reads needed) | | |

### 2.5 Admin workflow

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| ADMIN-01 | Overview | Open `/admin/overview` | 4 KPIs (Total; Open/In-Progress = all except RESOLVED/CLOSED; Resolved/Closed; Active Users) + by-status table (all 8, zeros shown) + by-committee table. Aggregate only — no subjects/names | | |
| ADMIN-02 | `/admin` redirect & sidebar | Open `/admin`; click each sidebar item | Redirects to `/admin/overview`; active panel highlighted; top nav has exactly the 4 admin links | | |
| ADMIN-03 | Create users (4 roles) | Create STUDENT, FACULTY_STAFF, COMMITTEE_STUDENT, COMMITTEE_FACULTY via dialog | Each created with temp password + forced change; committee roles require ≥1 committee; non-committee roles have committees disabled/cleared | | |
| ADMIN-04 | Create validations | Duplicate email; bad email; weak temp password; committee role with no committee; STUDENT with a committee checked (via API) | `DUPLICATE_EMAIL` on email field; policy errors; 400 `VALIDATION_ERROR` for committee mismatch | | |
| ADMIN-05 | Search/filter/paginate users | Search by partial name/email (300 ms debounce), filter role/status, page through >10 | Server-side results; filter/search resets to page 1; committees column shows names (raw id only if committee load failed) | | |
| ADMIN-06 | Edit user | Change designation/department/phone/committees; email field | Email read-only with hint; role change enforces committee rules; success notice “Done” | | |
| ADMIN-07 | Reset password | Reset a user's password; log in with old vs new | Old password + old tokens dead; new temp password forces change at login | | |
| ADMIN-08 🔁 | Deactivate/reactivate | Deactivate U1; try login; reactivate; login again | Deactivated: login → “account deactivated” (only revealed after correct password); existing tokens revoked immediately. Reactivated: login works | | |
| ADMIN-09 🔁 | Lockout guards | (a) Deactivate yourself. (b) With a single active admin: deactivate/demote them | (a) 409 `USER_SELF_DEACTIVATION_FORBIDDEN` dialog stays open. (b) 409 `ADMIN_LAST_ACTIVE_PROTECTED` | | |
| ADMIN-10 | Categories list | Open Categories panel | Active + inactive visible (inactive muted); no pagination bar; description truncated at 60 chars with full text on hover | | |
| ADMIN-11 | Create/edit category | Create with duplicate name; create valid; edit name/priority/description; edit committee | Duplicate → `CATEGORY_DUPLICATE` on name field; committee disabled on edit (“cannot be changed”); list updates in place | | |
| ADMIN-12 🔁 | Deactivate category | Deactivate “General”; check complainant form; check existing tickets | Category disappears from form/submission (API → 400 `CATEGORY_INACTIVE`); existing tickets keep category; reactivate restores | | |
| ADMIN-13 | Audit browser | Filter by action (19 values), date range; expand Details; paginate | Read-only 6-column table; Details shows Before/After/Metadata JSON (rating-only for feedback; no free text/passwords); filter/page change collapses expansion, resets page 1 | | |
| ADMIN-14 | Audit export CSV | Export with/without filters | Downloads BOM-prefixed CSV with server filename; notice “…downloaded as <filename>.”; contains expected actions; **no ticket subject/description/comment text anywhere** | | |
| ADMIN-15 | Audit export JSON + truncation | Export `format=json` (API); force >10k matching rows if feasible | Raw `AuditLog[]` JSON (no envelope); at 10,000 rows `X-Export-Truncated: true` + UI truncation notice | | |
| ADMIN-16 | Audit date boundaries | Pick Start=End=today (IST); include an event near 00:00/23:59 IST | Whole IST calendar day included (backend `$gte/$lte` on UTC bounds) | | |
| ADMIN-17 | Admin cannot read tickets | Open `/admin/users`… then a ticket detail URL as ADMIN; `GET /tickets/:id`, `/history`, `/messages` as ADMIN | Detail → “Not available for your role” card, **no Retry**; APIs 403 `RBAC_FORBIDDEN`. `GET /tickets` list as ADMIN returns metadata only (no subject/description/complainant/assignee) | | |
| ADMIN-18 | Non-admin blocked | As STUDENT open each `/admin/*` URL | Bounced to `/dashboard` (GUARD-02) | | |

### 2.6 Detail page & dialogs (all roles)

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| DET-01 | Layout/states | Open detail as each role; resize <900 px; nonexistent id; other's ticket | 65/35 layout collapses; skeleton → content; 404 card “Grievance not found”; 403 card; Back link → your role home | | |
| DET-02 | Actions follow server | Compare buttons shown vs `actions` block in network response for each role/status | Only server-allowed controls render (assign/priority/composer radios/uploader/close/reopen/feedback) | | |
| DET-03 | Modal behavior | Open each dialog; Tab through; Esc; overlay click; submit (slow) | Focus trapped, restored on close; Esc/overlay/X close when idle; during submit X hidden and Esc/overlay inert; typed text lost on Esc (no unsaved prompt — informational) | | |
| DET-04 | Stale page / concurrent edit | Open same ticket in two tabs; resolve in tab A; act in tab B | Tab B surfaces server error and reloads panel (409/403 handlers) — no silent overwrite | | |
| DET-05 | Refresh failure keeps old data | Load detail, then break API (stop backend) and trigger a reload action | Inline banner “Could not refresh this grievance”; old data remains visible | | |

## 3. API response validation

*Base:* `http://localhost:5000/api/v1` (health at `/api/health`). Copy tokens from login responses. Full request examples: `docs/api-examples.http`. **For every case also assert:** `X-Request-Id` present; error body matches `{success:false,error:{code,message,details?,requestId}}` with `error.requestId` == header; no `stack` field ever.

### 3.1 Cross-cutting

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| API-X-01 | Health probe | `GET /api/health` (no auth) | 200 `{success:true,data:{status:"ok",uptime}}` | | |
| API-X-02 | Unknown route / method | `GET /api/v1/nope`; `DELETE /tickets/<id>`; `PUT /admin/users/<id>` | 404 `ROUTE_NOT_FOUND`; no update/delete endpoints exist for tickets/messages/audit | | |
| API-X-03 | Missing/garbage token | No header; `Bearer garbage`; expired token; token of deleted/deactivated user | 401 `AUTH_TOKEN_MISSING` / `AUTH_TOKEN_EXPIRED`; deactivated → 403 `AUTH_ACCOUNT_DEACTIVATED` | | |
| API-X-04 | Malformed JSON & oversized body | POST login with broken JSON; POST >1 MB JSON | 400 `MALFORMED_JSON`; 413 `FILE_SIZE_EXCEEDED` | | |
| API-X-05 | Validation envelope | POST with schema violations (e.g. short subject) | 400 `VALIDATION_ERROR` with `details[{field,message}]` | | |
| API-X-06 | Pagination defaults/caps | `GET /tickets` with no params; `limit=999`; `page=0`; `limit=abc` | Defaults page 1/limit 20; limit capped 50; invalid → 400 `VALIDATION_ERROR`; `meta{page,limit,total,totalPages}` correct | | |
| API-X-07 | Malformed IDs | `GET /tickets/xyz`; `GET /tickets/<24-hex-unknown>` | Malformed → 400; well-formed unknown → 404 `RESOURCE_NOT_FOUND` | | |
| API-X-08 | Password-change gate | With temp-password token: `GET /tickets`; exempt routes `GET /auth/me`, `POST /auth/change-password`, `POST /auth/logout` | Non-exempt → 403 `AUTH_PASSWORD_CHANGE_REQUIRED`; exempt three succeed | | |
| API-X-09 | Rate limits | (a) 11 logins quickly (10/15 min/IP). (b) >300 requests/15 min (`RATE_LIMIT_MAX` can be lowered for test) | (a) 429 `RATE_LIMIT_EXCEEDED` after 10 (limit counts before validation). (b) 429 on global limiter | | |
| API-X-10 | CORS/headers | Request with allowed origin, disallowed origin, no origin | Allowed reflected; disallowed not matched; helmet headers present; `x-powered-by` absent | | |
| API-X-11 | No-stack hardening | Trigger a 500 path (e.g. audit-module developer error is internal-only — use any 4xx + malformed inputs) | No error response contains `stack` or raw exception text in any `NODE_ENV` | | |

### 3.2 Auth & profile

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| API-A-01 | Login success shape | `POST /auth/login` valid | 200 `{accessToken, expiresIn, user{…,mustChangePassword}}`; token is HS256 JWT `{sub,role,tokenVersion}` | | |
| API-A-02 | Login failures indistinguishable | Unknown email vs wrong password vs deactivated-with-wrong-password | First two identical 401 `AUTH_INVALID_CREDENTIALS` (dummy bcrypt burn); deactivated revealed only after correct password → 403 | | |
| API-A-03 | Login validation | Bad email format; missing password; >64-char password | 400 `VALIDATION_ERROR` (counts toward limiter) | | |
| API-A-04 | Change password | Wrong current → 400 `AUTH_CURRENT_PASSWORD_INCORRECT`; new==current → 400; weak new → 400 policy; valid → 200 with **fresh token**; old token then 401 | As stated; `mustChangePassword:false` afterwards | | |
| API-A-05 | Logout revokes all | Login (get token T1), login again (T2), logout with T1, retry T1+T2 | Both 401 `AUTH_TOKEN_EXPIRED` (tokenVersion bump) | | |
| API-A-06 | `GET /auth/me` freshness | Change role/committees in DB or via admin, then `/me` | Reflects DB state, not token claims (role/committeeIds always from DB) | | |
| API-A-07 | Profile update strictness | `PATCH /users/me {phone,department}` OK; add `role`/`email`/`isActive` fields; >20-char phone | OK → 200 updated user; extra fields → 400 (strict schema); service also filters fields | | |

### 3.3 Admin users, catalog, audit, stats

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| API-U-01 | Role guard | Each `/admin/*` endpoint as STUDENT/COMMITTEE_*; logged out | 403 `RBAC_FORBIDDEN` / 401 | | |
| API-U-02 | Create user | Valid bodies for all 5 roles; expect 201 | `mustChangePassword:true`; password stored only as bcrypt hash (check DB §4) | | |
| API-U-03 | Create negatives | Duplicate email (any case) → 409 `DUPLICATE_EMAIL`; weak temp password → 400; committee role without committees → 400; STUDENT with committees → 400; unknown committee id → 400; extra field → 400 strict | As stated | | |
| API-U-04 | List/search users | `?q=`, `role=`, `committeeId=`, `isActive=true/false`, paging | Correct filtered sets + meta; `isActive=false` string must not coerce true | | |
| API-U-05 | Update user | Patch fields; try patch `email`; demote last admin; deactivate self; deactivate last admin | Email immutable (rejected/absent in schema); guards → 409 codes; deactivate bumps tokenVersion; audit action matches (UPDATED/DEACTIVATED/REACTIVATED) | | |
| API-U-06 | Reset password | `POST /admin/users/:id/reset-password` | 204 No Content; target `mustChangePassword:true`, tokens revoked; unknown id → 404 | | |
| API-C-01 | Committees list | `GET /committees?page&limit` as any role | Paginated envelope, newest-first | | |
| API-C-02 | Categories list scoping | As STUDENT vs ADMIN with `includeInactive=true/false` | Non-admin never sees inactive (param honored only for ADMIN); ADMIN sees all | | |
| API-C-03 | Create category | ADMIN valid → 201; duplicate name → 409 `CATEGORY_DUPLICATE`; unknown committee → 400; non-admin → 403; missing defaultPriority → MEDIUM | As stated; category `name` is **globally** unique across committees | | |
| API-C-04 | Update category | Patch name/description/defaultPriority/isActive; try patch `committeeId`; duplicate rename | Committee change rejected (strict schema); deactivation does not cascade to tickets | | |
| API-C-05 | Committee members | `GET /committees/:id/members` as ADMIN / own-faculty / other-faculty / STUDENT / COMMITTEE_STUDENT | ADMIN any; faculty own only; others 403; returns full array (no pagination) of `{id,name,designation,role}`, active members only | | |
| API-S-01 | Admin stats | `GET /admin/stats` as ADMIN; check against DB counts | `{tickets{total,byStatus,byPriority,byCommittee[]}, users{active,inactive,byRole}}` zero-filled buckets; `byRole` counts active+inactive | | |
| API-S-02 | Audit list filters | `action` CSV, `actorId`, `actorRole`, `targetType`, `targetId`, `from/to`, paging; invalid action value | Filtered newest-first page + meta; actor populated with name | | |
| API-S-03 | Audit export | `format=csv` (BOM + CRLF + `Content-Disposition`), `format=json`, bad format → 400; >10k rows → `X-Export-Truncated` | Correct bodies/headers (API-15 UI case); export writes **no** audit row | | |

### 3.4 Tickets: create, read, summary

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| API-T-01 | Create happy path | STUDENT posts valid ticket (201) | `ticketNumber` matches `GRV-<year>-NNNNN`; status OPEN; committee/category from category; priority resolved (D-15); `actions` block present | | |
| API-T-02 | Create role guard | COMMITTEE_*/ADMIN post tickets | 403 `RBAC_FORBIDDEN` (route is complainant-only) | | |
| API-T-03 | Create validation | Subject <10 />150; description <20 />5000; bad categoryId format; unknown category → 404; inactive category → 400 `CATEGORY_INACTIVE`; bad priority enum → 400 | As stated | | |
| API-T-04 | Priority resolution D-15 | Omit priority; request below category default; request above; Ragging (URGENT default) with LOW | Omit → default; below → raised to default; above kept | | |
| API-T-05 | List scoping | Same query as STUDENT(owner/other), FACULTY, COMMITTEE_STUDENT, COMMITTEE_FACULTY, ADMIN | Complainants: own only. Committee: own committees only (+403 if `committeeId` outside scope). ADMIN: metadata-only items (no subject/description/complainant/assignee/lastActivityAt) | | |
| API-T-06 | List filters | `status=CSV`, `priority=CSV`, `scope=active/resolved` intersected with status, `categoryId`, `committeeId`, `assignedToMe=true` (committee) / as complainant | Correct intersections (empty intersection → empty page, not 400); unknown enum value → 400; `assignedToMe` ignored for non-committee | | |
| API-T-07 | Sort order | Create activity (message/transition) on an older ticket | Lists sort `lastActivityAt` desc; messages/transitions/assignments/priority/feedback all bump it | | |
| API-T-08 | Detail masking | `GET /tickets/:id` as each role | Owner: no `complainant` block. COMMITTEE_STUDENT: `complainant{name,designation}` only, actors masked (no ids). COMMITTEE_FACULTY: full profile + ids. ADMIN: 403. Out-of-scope: 403; unknown id: 404 | | |
| API-T-09 | Detail shape | Inspect resolved + feedback ticket DTO | `description`, `resolution{summary,resolvedBy,resolvedAt}` (null until resolved), `closedAt`, `reopenCount`, `feedback` (null until submitted), `attachments[]` visibility-filtered, `actions{allowedTransitions[],canAssign,canChangePriority,canPostPublicReply,canPostInternalNote,canUploadAttachment,canSubmitFeedback}` | | |
| API-T-10 | Summary counts | `GET /tickets/summary` per role (±`committeeId`) | `{total,byStatus(8 zero-filled),unassigned}` scoped correctly; ADMIN → 403; committee narrowing outside scope → 403 | | |
| API-T-11 | History timeline | `GET /tickets/:id/history` paging | Ascending merged STATUS_CHANGE + ASSIGNMENT entries; creation row `fromStatus:null`; SYSTEM rows actor `{name:"System",role:"SYSTEM"}`; masking per viewer; ADMIN → 403 | | |

### 3.5 Tickets: transitions, assignment, priority, feedback

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| API-W-01 | Happy-path chain | OPEN→UNDER_REVIEW→(assign)→ASSIGNED→IN_PROGRESS→RESOLVED→CLOSED with correct actors | Each 200 with new status; history row + audit `TICKET_STATUS_CHANGED` per move; `lastActivityAt` bump | | |
| API-W-02 | Invalid edges sweep | From each status try every non-edge `toStatus` (incl. skipping, backwards, CLOSED→anything, same-status) | 409 `TICKET_INVALID_TRANSITION`; status unchanged | | |
| API-W-03 | ASSIGNED via transitions | POST transition `toStatus:ASSIGNED` from OPEN/UNDER_REVIEW/REOPENED | 409 `TICKET_INVALID_TRANSITION` (assignment-only edge) | | |
| API-W-04 | Role/context denials | STUDENT resolve; COMMITTEE_STUDENT resolve; non-assignee student transition; faculty of other committee; non-owner complainant close/reopen | 403 `RBAC_FORBIDDEN` (edge exists, context fails) vs 409 rules per edge — verify codes match §3.5 expectations | | |
| API-W-05 | Required payloads | RESOLVED without summary / summary <20; WAITING/REOPENED without reason / reason <15; reason >1000; summary >3000 | 400 `VALIDATION_ERROR` with field detail | | |
| API-W-06 | Waiting loop | IN_PROGRESS→WAITING (reason) →IN_PROGRESS by complainant/faculty; invalid actors | Works for listed roles; complainant public message auto-resume is API-W-12 path | | |
| API-W-07 | Reopen policy | Reopen RESOLVED within window/count; after window (backdate `resolvedAt`); after `MAX_REOPENS_ALLOWED` reopens; by faculty vs owner | Allowed → REOPENED, `reopenCount++`, reason stored; violations → 409 `TICKET_REOPEN_POLICY_VIOLATION`; old resolution summary kept | | |
| API-W-08 | Re-resolve clears stamps | Reopen then resolve again | `resolvedAt/resolvedById/resolutionSummary` overwritten; `closedAt:null` | | |
| API-W-09 | Assignment rules | Faculty assigns from OPEN/UNDER_REVIEW/REOPENED (→ASSIGNED+history) and from ASSIGNED/IN_PROGRESS/WAITING (status kept); assignee validations (inactive/wrong committee/wrong role/not found → 400 `ASSIGNEE_INVALID`); non-faculty assign → 403; RESOLVED/CLOSED → 409 | As stated; `TicketAssignment` row + `TICKET_ASSIGNED` audit each time | | |
| API-W-10 | Priority endpoint | `PATCH …/priority` valid; same value (no-op, no audit row); invalid enum → 400; STUDENT → 403; CLOSED → 409 `TICKET_CLOSED`; other-committee faculty → 403 | As stated | | |
| API-W-11 | Feedback rules | Rating 0/6/3.5/`"5"` → 400; valid on RESOLVED → 201 detail; on OPEN → 400; by non-owner → 403; second submit → 409 `FEEDBACK_ALREADY_SUBMITTED`; comment >1000 → 400 | As stated; audit metadata carries rating only | | |
| API-W-12 | CAS concurrency | Fire two transitions / two feedbacks / transition+assign simultaneously (parallel curls) | Exactly one wins; loser 409; final state consistent (no double history for loser) | | |
| API-W-13 | `actions` accuracy | For a matrix of (role × status × assignee) compare `actions.allowedTransitions` + flags vs actual accept/deny | UI-offered == API-allowed in all cells | | |

### 3.6 Messages & attachments

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| API-M-01 | Post public message | Owner posts (201 `{message,ticketStatus}`) | Stored with sender snapshot; audit `MESSAGE_POSTED` metadata `{messageId,isInternal}` only (no body) | | |
| API-M-02 | Internal-note isolation | Faculty posts internal; list as complainant (UI+API); list as committee | Complainant list excludes internal at DB level; committee sees all, ascending | | |
| API-M-03 | Message role matrix | Complainant internal → 403 `INTERNAL_NOTE_FORBIDDEN`; student-assignee internal OK/public OK; student non-assignee public → 403, internal OK; faculty both OK; ADMIN → 403; other-committee → 403; CLOSED → 409 `TICKET_CLOSED` | Per D-13 matrix | | |
| API-M-04 | Message validation/paging | Empty/whitespace body → 400; >4000 → 400; `page/limit` + meta; newest-page semantics in UI vs ascending API | As stated | | |
| API-M-05 | Auto-resume via message | Complainant public reply on WAITING ticket | Ticket → IN_PROGRESS (history as complainant); message still stored even if resume CAS loses | | |
| API-F-01 | Upload happy path | Multipart 1–3 valid files (+`isInternal`) → 201 DTO list | Rows created; files under `UPLOAD_DIR/<YYYY>/<MM>/<uuid>.<ext>`; `originalName` kept ≤255; `storagePath` never exposed in responses | | |
| API-F-02 | Upload violations | 0 files → 400; 4 files → 413 `FILE_SIZE_EXCEEDED`; >5 MB → 413; `.txt` MIME → 415 `FILE_TYPE_NOT_ALLOWED`; PDF extension with text content (magic-byte mismatch) → 415; PNG-named JPEG → 415 | As stated; **no files left on disk and no DB rows** after any failure | | |
| API-F-03 | Upload permissions | Complainant `isInternal=true` → 403 `INTERNAL_NOTE_FORBIDDEN`; student non-assignee → 403; ADMIN → 403; CLOSED → 409; bad `isInternal` value → 400 | As stated; cleanup verified in `UPLOAD_DIR` | | |
| API-F-04 | Download | `GET /attachments/:id` as owner / committee / other-committee / complainant-on-internal / ADMIN / logged-out | Authorized → stream with `Content-Disposition: attachment`, stored MIME, `nosniff`; internal-for-complainant → 403; wrong scope → 403; unknown → 404; headers sanitized for weird filenames (quotes/newlines/unicode) | | |
| API-F-05 | Missing file on disk | Delete file under `UPLOAD_DIR`, retry download | 404 `RESOURCE_NOT_FOUND` + server error log (row remains — LIM-09) | | |
| API-F-06 | Path traversal | (DB tamper) set `storagePath` outside `UPLOAD_DIR`, retry download | Refused 404; logged | | |

## 4. Database operations validation (mongosh)

DB name from your `MONGO_URI` (example DB: `grievance_redressal_db`). Run after §2/§3 flows.

| ID | Case | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| DB-01 | Collections & indexes | `db.getCollectionNames()`; `db.tickets.getIndexes()` etc. | 10 collections (see §0.2); unique: `users.email`, `committees.code`, `committees.name`, `categories.name`, `tickets.ticketNumber`, `attachments.storedName`; listed compound indexes present | | |
| DB-02 | User document | Inspect a created user | `passwordHash` bcrypt (`$2a$12$…`), never plaintext; `mustChangePassword`, `tokenVersion`, `committeeIds`, timestamps correct; email lowercase | | |
| DB-03 | Ticket numbering | Create several tickets (parallel ×10 via API); inspect `counters` + tickets | One `counters` doc `ticket_<year>`; `seq` == max issued; `GRV-<year>-NNNNN` distinct (gaps allowed, duplicates never — check `99999` overflow behavior only via seed counter if feasible) | | |
| DB-04 | Ticket document lifecycle | Inspect ticket after create/assign/message/resolve/reopen/close/feedback | Fields per §3.4 (ticket.model): `status`, `currentAssigneeId`, `resolvedById/At`, `closedAt`, `reopenCount`, `feedback{rating,comment,submittedAt}`, `lastActivityAt` bumped by every activity | | |
| DB-05 | Append-only collections | After a full lifecycle: count `ticketstatushistories`, `ticketassignments`, `ticketmessages`, `auditlogs` | One history row per status change (+creation `fromStatus:null`, auto-close `changedById:null/changedByRole:"SYSTEM"`); assignment rows match assigns; messages match posts | | |
| DB-06 🔁 | Immutability enforced (app-level) | Try updating/deleting a history/message/audit doc **through the app layer** (e.g. a test script using Mongoose models) | 409 `IMMUTABLE_RECORD` for update/delete/save/bulkWrite paths | | |
| DB-07 ⚠️ | Immutability bypass (raw driver) | `db.ticketmessages.updateOne(…)` / `deleteOne(…)` in mongosh | ⚠️ Succeeds — plugin is Mongoose-only (LIM-03). Confirm exposure acceptable / note for hardening | | |
| DB-08 | Audit redaction | Inspect `auditlogs` for login, message, feedback, ticket events | `beforeState/afterState` whitelisted scalars only (ticket: status/priority/assignee/category/committee; user: role/designation/committees/isActive); COMMITTEE/ATTACHMENT/AUTH states null; **no** subject/description/body/comment/passwordHash anywhere; failed-login metadata has email only | | |
| DB-09 | Audit completeness | Filter audit by `targetId=<ticket>` after full lifecycle | Events present: CREATED, ASSIGNED, STATUS_CHANGED (×n), AUTO_CLOSED if applicable, PRIORITY_CHANGED, MESSAGE_POSTED, ATTACHMENT_UPLOADED, FEEDBACK_SUBMITTED with correct actors | | |
| DB-10 | Visibility filters at DB level | As complainant list messages/attachments (API) with internal rows present | Response excludes `isInternal:true` (query-level filter, not UI masking) | | |
| DB-11 | Category/committee integrity | Deactivate category; inspect tickets | Tickets retain `categoryId`; new submissions rejected; category name uniqueness global (same name under another committee → duplicate) | | |
| DB-12 | Attachment metadata vs disk | `db.attachments.find()`; `ls -R $UPLOAD_DIR` | 1:1 row↔file `YYYY/MM/<uuid>.<ext>`; `storagePath` stored relative; sizes match `sizeBytes`; failed uploads left neither | | |
| DB-13 | No transactions / partial writes ℹ️ | Review write order in code paths (create/transition/assign) | Ticket row commits before history/audit; history/assignment failure = log-only, audit failure propagates after commit change (LIM-02). Observe via logs if you inject a failure | | |
| DB-14 | Growth/retention ℹ️ | Mongo stats on a busy DB | No TTL/purge on audit/messages/history/attachments (LIM-03 family) — record sizes for planning | | |

## 5. Known limitations (documented — verify, don't re-file as new bugs)

| ID | Limitation | Where / implication for testing |
|---|---|---|
| LIM-01 | Session token in `sessionStorage` (JS-readable, per-tab) | AUTH-UI-10; XSS would expose token — no httpOnly cookie in prototype |
| LIM-02 | No DB transactions; CAS + log-only compensation; audit failure can leave a committed change unaudited | API-W-12, DB-13 |
| LIM-03 | Append-only enforced only in Mongoose app layer; raw driver/mongosh bypasses; `attachments` not immutable; no TTL/retention; `lastActivityAt`/attachment/audit target indexes missing (perf only) | DB-06/07/14 |
| LIM-04 | Wrong-role & unknown URLs silently redirect home (no 404/denied page) | GUARD-02/04 |
| LIM-05 | Committees are seed-only (no create/edit UI/API); category names globally unique; category list & dropdown cap at 50 with no pagination (6th+ pages hidden) | API-C-03, ADMIN-10/11 |
| LIM-06 | Grievance creation is two-step (ticket, then attachments); attachment failure leaves live ticket; flash banners lost on refresh | COMP-08/09 |
| LIM-07 | No realtime/polling — pages stale until reload/action; lazy auto-close only on scoped reads (≤50/call) | DET-04, COMM-21 |
| LIM-08 | Soft client limits: message >4000 error only on submit; dialog `maxLength` makes >1000 unreachable; profile phone unvalidated; duplicate files silently dropped | COMP-14/23, API-M-04 |
| LIM-09 | Seed re-run overwrites seeded committee/category fields; DB-row-without-file → download 404; crash between multer write and DB insert can orphan files; counter numbers can gap on failed creates | SET-05, API-F-05, DB-03 |
| LIM-10 | Audit export capped at 10,000 rows; JSON export has no envelope; custom export headers need CORS `exposedHeaders` for cross-origin deploys (works via Vite proxy) | API-S-03 |
| LIM-11 | KPI definitions differ per dashboard (committee “Resolved” excludes CLOSED; complainant “Open” excludes WAITING) | COMP-01, COMM-01 |
| LIM-12 | Out of scope by design: OAuth/SSO/ERP, email/SMS/push notifications, OTP, SLA calendars, auto-routing/AI, mobile apps, multi-tenancy; no forgot-password flow (admin reset only) | Spec 01 §1.1 |
| LIM-13 | Test-suite noise: 1 frontend timing flake (`adminWorkspace` aria-current) passes in isolation; React Router v6 future-flag warnings; `multer@1.x`/`uuid@9` deprecation advisories deferred | §0.1 |
| LIM-14 | Single-process in-memory rate limiters (login + global) — reset on restart, not shared across processes | API-X-09 |
| LIM-15 | `/__gallery` exists only in dev builds (fake user) — absent in production, not a defect | GUARD note |
| LIM-16 | Frontend-only details: category description never shown to complainants despite dialog hint; role dropdown shows raw enums (`STUDENT`…); PaginationBar shows on single-page results; small row buttons <44 px in admin tables | ADMIN-03/10/11 |

## 6. Suggested execution order for your side

1. §1 Setup (SET-01…06) → resolve Note N-1 credentials mismatch first.
2. §3.1 cross-cutting + §3.2 auth (fast, catches config/token issues early).
3. §2.1–2.2 UI auth/guards, then the golden path: COMP-03 → COMM-06/13/16 → COMP-16/19 → ADMIN-13/14 (mirrors the documented master checklist).
4. Remainder of §2 by role, then §3.3–3.6 API negatives.
5. §4 DB checks last (needs data from earlier sections).
6. Re-run 🔁 cases after fixes; note environment (DB name, env values, browser) with your results.

## 7. Sign-off

| Field | Value |
|---|---|
| Tested by / date | |
| Backend commit / frontend commit | |
| Environment (Node, MongoDB, browser) | |
| Total cases | 171 — Setup 6 · UI 84 (AUTH 11, GUARD 5, COMP 24, COMM 21, ADMIN 18, DET 5) · API 67 (X 11, A 7, U 6, C 5, S 3, T 11, W 13, M 5, F 6) · DB 14 |
| Pass / Fail / Blocked | |
| Defects raised (IDs) | |
