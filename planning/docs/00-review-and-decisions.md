# 00 — Spec Review, Gap Analysis & Binding Decisions (the "Addendum")

> **Precedence rule (D-01):** Where this Addendum conflicts with `docs/specs/00–05`, **this Addendum wins.**
> The original specs stay unmodified for traceability. Any agent who finds a *new* conflict must log it in `state.md → Open Questions` and follow the safest reading until a human decides.

Spec aliases used everywhere: `00` master guide · `01` product & architecture · `02` database schema · `03` API/FSM/errors · `04` frontend design (**the "Design Reference Guide"**) · `05` seed guide.

---

## Part A — Inconsistencies Found

| ID | Sev | Where | Conflict | Resolved by |
|---|---|---|---|---|
| C-01 | **Blocker** | 01/02/03 vs 05 | Committee codes are `COMM_ACAD/COMM_GEN/COMM_RAG/COMM_ACC` in 01/02/03 (and the schema `enum`), but the seed uses `ACAD_EXAM/GENERAL/RAGGING/ACCOUNTS`. With `runValidators: true` the seed fails. | D-03 |
| C-02 | **Blocker** | 02 vs 00/05 | User field is `name` in schema/API; seed and master guide use `fullName` (`name` is `required` → seed `User.create` fails validation). | D-04 |
| C-03 | High | 05 vs 01/02 | Seed writes `canSubmitTickets` (not in schema, silently dropped); 01 says ADMIN/committee "No (Default)… unless granted explicit requester privileges" but no mechanism exists. | D-04, D-12 |
| C-04 | High | 05 vs 02 | Seed writes `AuditLog.metadata`; schema has no `metadata` (dropped by strict mode). | D-05 |
| C-05 | Med | 01 vs 00 vs 02 | Masked identifiers named `rollNumber/employeeId`, `userId`, `fullName` — schema fields are `institutionalId`, `requesterId`, `name`. | D-19 |
| C-06 | Low | 00 vs 01/02 | "9 collections" (01) vs "10 Mongoose schemas" (00, 02 has 10). Master guide cites files `01-…05-` and an `enforceImmutability` plugin that don't exist as named; uploaded files have different names. | D-01, D-08 |
| C-07 | Med | 02 | Duplicate index declarations (`unique:true` / `index:true` **and** `schema.index`) on `users.email`, `tickets.ticketNumber`, → Mongoose duplicate-index warnings. | D-07 |
| C-08 | High | 02 vs 00/03 | Lazy auto-close is performed by the *system*, but `TicketStatusHistory.changedById` / `changedByRole` are `required`. | D-06 |
| C-09 | Med | 00 vs 01/03 | Auto-close hard-codes "7 days"; env has `REOPEN_WINDOW_DAYS`. 03 also lets *faculty* close "after window elapses", which the auto-close makes redundant. | D-14 |
| C-10 | Med | 03 §3.4 | Reopen window is tagged "(complainant)" — unclear for faculty. `reopenCount<2` hard-coded vs `MAX_REOPENS_ALLOWED`. | D-14 |
| C-11 | Med | 03 | `OPEN/UNDER_REVIEW → ASSIGNED` appears both as a transition and as a side-effect of `POST /assignments` (two write paths for one state change). | D-14 |
| C-12 | Med | 01 §1.2.3 | `COMMITTEE_STUDENT`: replies/uploads on **assigned** cases but internal notes on **committee** cases; status-transition rights are "Limited" with no definition of whose cases. | D-13 |
| C-13 | **High** | 01 §1.3.3 | Forced-password-change gate allows only `/auth/me` and `/auth/change-password`; the user cannot **log out** (UI disables nav). | D-16 |
| C-14 | **High** | 03 §3.6 + 00 | Wrong `currentPassword` on change-password has no code; reusing `AUTH_INVALID_CREDENTIALS` (401) triggers the frontend's global "401 → logout" interceptor. | D-16 |
| C-15 | Med | 01/03 | ADMIN "blocked from reading description/messages *unless explicitly permitted*" is undefined. Matrix says "View Own Grievances: Yes" for roles that cannot create. Matrix says ADMIN "Manage Committees" but no committee write endpoints exist. | D-12 |
| C-16 | Med | 04 | Nav mismatches: global frame shows `Dashboard | My Grievances | Submit Grievance | Profile`, role list says `Dashboard | New Grievance | Profile`. Committee nav has "Assigned to Me" but no page/filter. Admin has 4 nav links **and** a 4-item split panel **and** a standalone `AuditLogsPage`. No `ProfilePage` though nav + `PATCH /users/me` exist. | D-26 |
| C-17 | Med | 04 vs 03 | New-grievance form includes attachments, but `POST /tickets` is JSON; upload is a second call to a different endpoint (partial-failure handling undefined). | D-20 |
| C-18 | **High** | 02 | `AuditLogs.beforeState/afterState` are free-form: a `TICKET_CREATED` log could copy `subject/description` (ADMIN could read confidential text); `USER_*` logs could copy `passwordHash`. | D-18 |
| C-19 | High | 02 §2.3 | Hook throws plain `Error` → surfaces as 500, not `409 IMMUTABLE_RECORD`. Hooks also miss `save()` on existing docs, document-level `deleteOne/updateOne`, `findOneAndReplace`, `bulkWrite`. | D-08 |
| C-20 | Med | 01/03 | Flows write ticket + history + audit "together", but a standalone `mongod` has no multi-document transactions. | D-09 |
| C-21 | Low | 02/04 | UI shows an "Updated" column, but messages live in another collection so `ticket.updatedAt` doesn't move on new replies. | D-27 |
| C-22 | Low | 01 | `bcryptjs / argon2` and `Zod / Joi` left open → parallel agents will diverge. Env list (01) lacks `ADMIN_*`; seed must not require `JWT_SECRET`. | D-02, D-24 |
| C-23 | Low | 03 §3.5 | Name rule "alphabetic/spaces/dots only" rejects `O'Brien`, `Anne-Marie`. | D-17 |
| C-24 | Med | 03 vs 04 | Ragging defaults to `URGENT`, but the form lets complainants pick any priority (can downgrade). | D-15 |

## Part B — Missing Details Needed for a Working Prototype

| ID | Gap | Added by |
|---|---|---|
| G-01 | **No response DTO shapes** are defined anywhere (the biggest risk for parallel FE/BE work). | Part D |
| G-02 | `GET /tickets` filters needed by UI: status, priority, category, committee, "My Cases", Active/Resolved toggle. | Part D §D.2 |
| G-03 | No endpoint for the dashboard KPI cards. | `GET /tickets/summary` |
| G-04 | Faculty "Assign To" dropdown needs committee members; `/admin/users` is ADMIN-only. | `GET /committees/:id/members` |
| G-05 | Admin Categories tab must list **inactive** categories to re-activate them. | `GET /categories?includeInactive=true` (ADMIN) |
| G-06 | Detail page needs attachments + "what may I do" flags without re-implementing the FSM in React. | Detail DTO `attachments[]`, `actions` |
| G-07 | Upload contract (field names, `isInternal`, linking). | D-20 |
| G-08 | How a complainant reply moves `WAITING_FOR_INFORMATION → IN_PROGRESS`. | D-14 |
| G-09 | Canonical audit action list, redaction, SYSTEM actor. | D-18, Part D §D.5 |
| G-10 | Missing error codes. | Part D §D.4 |
| G-11 | Health endpoint, request-id, structured logging, 404 handler. | BE-00 |
| G-12 | Test stack & npm scripts; lint + import-boundary enforcement. | D-02, D-10, BE-00 |
| G-13 | Magic-byte validation with no library chosen. | D-02 / D-20 |
| G-14 | CSV export rules (escaping, formula-injection, cap). | D-21 |
| G-15 | Last-admin / self-deactivation lockout protection. | D-17 |
| G-16 | Dev proxy, CORS, timezone display, root README/run instructions. | D-23, BE-00, FE-00 |
| G-17 | Global rate limit (only login limiter specified). | BE-00 |
| G-18 | Orphan-file cleanup when DB write fails after multer saved the file. | D-20 |
| G-19 | Definition of "open" for messages/uploads. | D-20 |

---

## Part C — Binding Decisions

**D-01 Precedence.** Addendum > `docs/specs/*`. State ledger (`state.md`) > both for *progress* facts.

**D-02 Tech choices (no further options).** Node 20, **CommonJS**, Express 4, Mongoose 8, `bcryptjs` (12 rounds), `jsonwebtoken` (HS256), **Zod**, `multer`, `uuid`, `helmet`, `cors`, `express-rate-limit`, `dotenv`. **No `file-type` library** — magic bytes are checked by a ~20-line helper (PDF `25 50 44 46 2D`, JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`). CSV is hand-written. Backend tests: **Jest + Supertest + mongodb-memory-server**. Lint: **ESLint + Prettier**. Frontend: **Vite + React (JavaScript, no TypeScript)**, `react-router-dom` v6, `axios`, `lucide-react`, plain CSS (tokens in `styles/tokens.css`, component CSS Modules `*.module.css`), **Vitest + React Testing Library**.

**D-03 Committee codes** = `COMM_ACAD, COMM_GEN, COMM_RAG, COMM_ACC` (schema wins). Seed names/descriptions from `05` stay; only `code` changes (`COMM_ACAD` ↔ Academic & Examination Committee, etc.). Category `Academic/Exam→COMM_ACAD`, `General→COMM_GEN`, `Ragging→COMM_RAG`, `Accounts→COMM_ACC`.

**D-04 User fields.** Canonical: `name`, `email`, `passwordHash`, `role`, `designation`, `department`, `institutionalId`, `phone`, `committeeIds`, `isActive`, `mustChangePassword`, `tokenVersion`, `lastLoginAt`. `fullName` and `canSubmitTickets` **do not exist**. Seed maps `ADMIN_FULL_NAME` → `name`.

**D-05 AuditLog** gains `metadata: { type: Mixed, default: null }`.

**D-06 System actor.** `TicketStatusHistory.changedById` is **nullable** (`null` ⇒ system) and `changedByRole` allows the extra value `'SYSTEM'`. Same for `AuditLog.actorId` (already nullable). API actors for system events render as `{ name: "System", role: "SYSTEM" }`.

**D-07 Index rule.** Single-field unique/index → field-level option only. `schema.index()` only for compound indexes. Never both. (Remove the redundant `userSchema.index({email:1})`, `ticketSchema.index({ticketNumber:1})`.)

**D-08 Immutability plugin** — `src/shared/enforceImmutability.js`, applied to `AuditLog`, `TicketStatusHistory`, `TicketAssignment`, `TicketMessage`. Blocks: query hooks `updateOne updateMany findOneAndUpdate findOneAndReplace replaceOne deleteOne deleteMany findOneAndDelete`, `bulkWrite` (when it contains non-insert ops), document `save()` when `!isNew`, document `deleteOne/updateOne`. Throws `ImmutableRecordError` (extends `AppError`, 409, `IMMUTABLE_RECORD`). `Ticket` and `Attachment` are **not** immutable.

**D-09 No transactions.** Write order for any mutating ticket operation: (1) atomic conditional update of the ticket (`findOneAndUpdate` with the expected `status`/field in the filter — **compare-and-set**; `null` result ⇒ `409`), (2) append history/assignment/message, (3) `audit.record()`. Failures after (1) are logged with `requestId`; no rollback in the prototype.

**D-10 Backend architecture — few deep modules, small public interfaces.**
```
backend/src/
  app.js  server.js
  config/        env.js db.js
  constants/     roles.js ticketStatus.js errorCodes.js auditActions.js
  middlewares/   requestId.js auth.js rbac.js validate.js notFound.js error.js rateLimit.js
  shared/        AppError.js asyncHandler.js response.js pagination.js password.js logger.js enforceImmutability.js
  modules/
    audit/          # record(), query(), exportCsv()
    users/          # identity data + admin mgmt + profile
    auth/           # login/logout/change-password/me + token logic
    catalog/        # committees + categories
    tickets/        # THE deep module: lifecycle, FSM, visibility, DTOs
    conversations/  # messages + attachments (storage, magic bytes)
    reporting/      # admin stats
  routes/v1/index.js   # mounts each module's `router` — nothing else
  scripts/seedInit.js
backend/tests/{unit,integration}/
```
Each module folder: `index.js` (**only** public surface: `router` + named service functions), `*.model.js`, `*.service.js`, `*.controller.js`, `*.routes.js`, `*.schemas.js` (Zod), `*.dto.js`. **Rule:** code outside a module may `require('../<module>')` only (never its internals). Enforced by ESLint `no-restricted-paths` (BE-00). Controllers are thin (parse → call service → `response.ok`), services hold logic and never touch `req/res`.

**D-11 Frontend architecture.** Follow `04 §4.3.1` and add: `src/hooks/`, `src/utils/` (formatters, `roleHome`), `src/constants/` (roles, statuses, nav), `src/styles/` (`tokens.css`, `global.css`), `src/pages/profile/ProfilePage.jsx`, `src/pages/admin/{panels}/`, `src/tests/`. Axios is imported **only** in `src/api/axiosClient.js`; pages never call axios directly. UI primitives take props only (no API calls). Business rules (who may do what) come from the backend `actions` block — React never re-implements the FSM.

**D-12 Access model (clarifies 01 §1.2.3 & 03 §3.2.3).**
- Only `STUDENT` and `FACULTY_STAFF` create grievances. No override mechanism. "View Own Grievances" for committee/admin = n/a.
- `ADMIN` never reads ticket content: `GET /tickets` returns metadata-only items; `GET /tickets/:id`, `/messages`, `/history`, `/attachments/:id`, `/summary` → `403 RBAC_FORBIDDEN`. Admin uses `/admin/stats` and `/admin/audit-logs`.
- Committee/Category *write* endpoints: categories only. Committees are **seed-managed** in the prototype (matrix "Manage Committees" ⇒ read + membership assignment via user management).
- Out-of-scope or non-existent ticket: non-existent ⇒ `404 RESOURCE_NOT_FOUND`; exists but caller lacks scope ⇒ `403 RBAC_FORBIDDEN`.

**D-13 COMMITTEE_STUDENT rights (final).** In their own `committeeIds` only: view all committee tickets (masked); post **internal notes** on any; post **public replies** and **upload attachments** only on tickets where `currentAssigneeId === self`; transitions only `ASSIGNED→IN_PROGRESS` and `IN_PROGRESS→WAITING_FOR_INFORMATION`, and only when assignee. No assign, priority, resolve, reopen, close.

**D-14 FSM clarifications (03 §3.4 stays the matrix, with these edits).**
1. `→ASSIGNED` happens **only** inside the assignment operation (`POST /assignments`), which internally calls the FSM; `POST /transitions` rejects `toStatus: ASSIGNED` with `409 TICKET_INVALID_TRANSITION`. Assigning while `OPEN | UNDER_REVIEW | REOPENED` ⇒ status becomes `ASSIGNED` (history row written). Assigning while `ASSIGNED | IN_PROGRESS | WAITING_FOR_INFORMATION` ⇒ status unchanged (assignment row only). Assigning in `RESOLVED | CLOSED` ⇒ `409 TICKET_INVALID_TRANSITION`.
2. `RESOLVED→REOPENED`: allowed for `STUDENT`/`FACULTY_STAFF` (own) and `COMMITTEE_FACULTY`, **same rules for all**: `now ≤ resolvedAt + REOPEN_WINDOW_DAYS` and `reopenCount < MAX_REOPENS_ALLOWED`, else `409 TICKET_REOPEN_POLICY_VIOLATION`.
3. `RESOLVED→CLOSED`: only complainant ("Confirm & Close") or **system auto-close**. `COMMITTEE_FACULTY` is removed from this row (auto-close makes it redundant).
4. **Auto-close** = system transition `RESOLVED→CLOSED` when `now > resolvedAt + REOPEN_WINDOW_DAYS`; history `changedById:null, changedByRole:'SYSTEM', reason:'Auto-closed after reopen window'`; audit `TICKET_AUTO_CLOSED`. Triggered lazily by `tickets.autoCloseExpired(scopeFilter)` inside detail-get, list and summary (max 50 rows per call, CAS-safe).
5. **Auto-resume:** when a complainant posts a *public* message on a `WAITING_FOR_INFORMATION` ticket, the messages operation calls `tickets.transition(... IN_PROGRESS)` as that user (history row written). Faculty may also resume manually.
6. All env-driven: `REOPEN_WINDOW_DAYS`, `MAX_REOPENS_ALLOWED` — no hard-coded 7 / 2.
7. Resolve sets `resolvedById`, `resolvedAt`, `resolutionSummary`. Reopen keeps old summary until re-resolved; re-resolve overwrites and updates `resolvedAt`. Feedback is once per ticket and survives reopen.

**D-15 Priority at create.** Omitted ⇒ `category.defaultPriority`. Provided ⇒ accepted only if rank ≥ category default (`LOW<MEDIUM<HIGH<URGENT`); lower ⇒ silently raised to the default. Ragging therefore stays `URGENT`.

**D-16 Auth details.**
- Gate-exempt routes while `mustChangePassword`: `GET /auth/me`, `POST /auth/change-password`, **`POST /auth/logout`**.
- Wrong `currentPassword` ⇒ `400 AUTH_CURRENT_PASSWORD_INCORRECT`. `newPassword === currentPassword` ⇒ `400 VALIDATION_ERROR`.
- Middleware order: verify JWT → load user from DB (role & `committeeIds` always from DB, never the token) → `isActive` → `tokenVersion` → `mustChangePassword` gate.
- Login: same `401 AUTH_INVALID_CREDENTIALS` for unknown email and bad password (run a dummy bcrypt compare for unknown email); deactivated ⇒ `403 AUTH_ACCOUNT_DEACTIVATED` only **after** the password verifies. Update `lastLoginAt`. Audit `AUTH_LOGIN_SUCCESS` / `AUTH_LOGIN_FAILED` (`actorId:null`, `metadata.email` only for failed).
- Login limiter 10/15 min/IP; plus global limiter 300/15 min/IP.

**D-17 Admin user rules.** Email immutable after creation. `PATCH` may change `name, role, designation, department, institutionalId, phone, committeeIds, isActive`. `committeeIds` rule from 03 §3.5 re-validated on every role/committee change. Cannot deactivate self (`409 USER_SELF_DEACTIVATION_FORBIDDEN`) or the last active admin (`409 ADMIN_LAST_ACTIVE_PROTECTED`); same for demoting the last admin. Deactivation increments `tokenVersion`. `reset-password` ⇒ `204`. Name regex: letters (any script), spaces, `.`, `'`, `-`; 2–100 chars.

**D-18 Audit privacy.** `beforeState/afterState` store **only whitelisted scalar fields**: tickets → `{status, priority, currentAssigneeId, categoryId, committeeId}`; users → `{role, designation, committeeIds, isActive}`; categories → `{name, committeeId, defaultPriority, isActive}`. Never `subject`, `description`, message `body`, `passwordHash`, or tokens. Messages/attachments audit via `metadata` ids/flags only. `audit.record()` enforces the whitelist per `targetType`. Audit write failures **propagate** (fail closed), except `AUTH_LOGIN_FAILED` (best effort).

**D-19 Masking DTO.** `COMMITTEE_STUDENT` never receives `requesterId`, `email`, `phone`, `department`, `institutionalId`, user `id` of the complainant. The complainant is `{ name, designation }`. Every *actor* object in messages/history/assignments for a `COMMITTEE_STUDENT` caller is `{ name, designation, role }` (no `id`); the ticket complainant's own messages are tagged `isComplainant: true`. `COMMITTEE_FACULTY` gets the full complainant profile. Complainants see their own `complainant` minimal block and **never** internal notes/attachments.

**D-20 Messages & attachments.**
- "Open" = status ≠ `CLOSED`. Posting messages/uploading on `CLOSED` ⇒ `409 TICKET_CLOSED`.
- Complainants: own tickets, `isInternal` forced `false` (sending `true` ⇒ `403 INTERNAL_NOTE_FORBIDDEN`). `isInternal` defaults to `false` when omitted.
- Upload: `multipart/form-data`, field `files` (1–3), optional text field `isInternal` (committee only). Attachments belong to the **ticket** (no `messageId` linking in the prototype; schema field stays `null`). Ticket detail embeds the attachment list (visibility-filtered).
- Storage: `UPLOAD_DIR/<YYYY>/<MM>/<uuid>.<ext>` (ext from validated MIME, never from the client name). After multer writes, validate magic bytes against the claimed MIME; on any failure **delete all files of that request** and return `415/413`. If the DB insert fails, delete the files. Download sets `Content-Disposition: attachment; filename*=UTF-8''…` + `X-Content-Type-Options: nosniff`.
- **Create-ticket flow with files** (frontend): `POST /tickets` → then `POST /tickets/:id/attachments`. If upload fails, navigate to the new ticket and show "Grievance submitted; attachments failed — retry" (ticket is not rolled back).

**D-21 CSV export.** `GET /admin/audit-logs/export?format=csv|json` + same filters as the list. Hard cap 10,000 rows (`meta`/header `X-Export-Truncated: true` if capped). CSV: RFC-4180 quoting, UTF-8 BOM, cells starting with `= + - @ \t \r` are prefixed with `'`. Filename `audit-logs-<YYYYMMDD-HHmm>.csv`. Frontend downloads via authenticated `axios` blob (a plain `<a href>` cannot send the Bearer token).

**D-22 Ticket numbers.** `GRV-<UTC year>-<seq padded to 5>` from `counters._id = "ticket_<year>"`. Gaps are acceptable (increment then failed save). Beyond 99999 the number simply grows to 6 digits.

**D-23 Time.** API = ISO-8601 UTC. UI renders `Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata'})` via `utils/formatDate.js`.

**D-24 Environment (full list).** Backend `.env.example`: `NODE_ENV PORT MONGO_URI JWT_SECRET JWT_EXPIRES_IN CORS_ORIGIN UPLOAD_DIR MAX_FILE_SIZE_BYTES MAX_FILES_PER_UPLOAD REOPEN_WINDOW_DAYS MAX_REOPENS_ALLOWED LOG_LEVEL ADMIN_FULL_NAME ADMIN_EMAIL ADMIN_INITIAL_PASSWORD`. `config/env.js` (Zod) validates the runtime set (everything except `ADMIN_*`, which only `seedInit.js` validates). Frontend `.env.example`: `VITE_API_BASE_URL=/api/v1` (Vite dev proxy → `http://localhost:5000`).

**D-25 Lists.** All list endpoints: `page>=1`, `1<=limit<=50`, default sort newest-first, `meta{page,limit,total,totalPages}`.

**D-26 Frontend routes & nav (final).**
| Role | Home | Top-nav (≤4) |
|---|---|---|
| STUDENT / FACULTY_STAFF | `/dashboard` | Dashboard · New Grievance · Profile |
| COMMITTEE_* | `/committee` | Committee Queue · Assigned to Me · Profile |
| ADMIN | `/admin/overview` | Overview · User Management · Categories · Audit Logs |
Routes: `/login`, `/change-password`, `/dashboard`, `/tickets/new`, `/tickets/:ticketId`, `/profile`, `/committee` (all cases), `/committee/assigned` (same component, `assignedToMe` preset), `/admin/overview|users|categories|audit-logs` (split-panel shell, one panel per route). Header username links to `/profile` for **all** roles (so ADMIN can reach it). No standalone `AuditLogsPage` — it is `AuditLogsPanel`. Admin panels are registered in `pages/admin/adminPanels.js` so new panels never edit the shell.

**D-27 `lastActivityAt`.** `Ticket` gains `lastActivityAt: Date` (set on create, any status change, assignment, priority change, message, attachment). UI "Updated" column and default list sort use it.

---

## Part D — API Contract (DTOs, params, errors)

All responses use the `03 §3.1` envelopes. IDs are strings. `…?` = may be absent.

### D.1 DTOs
```jsonc
// Actor
{ "id?": "…", "name": "Prof. Rao", "designation": "Professor", "role": "COMMITTEE_FACULTY" }   // id omitted for COMMITTEE_STUDENT callers (D-19); system: {name:"System",role:"SYSTEM"}

// AuthUser (login/me)
{ "id","name","email","role","designation","department","institutionalId","phone","committeeIds":[],"mustChangePassword":false,"lastLoginAt" }
// Login → { accessToken, expiresIn: 28800, user: AuthUser }

// AdminUser = AuthUser + { "isActive", "createdAt" }

// Committee { id, code, name, description, isActive }
// Category  { id, name, description, committeeId, committee?:{id,code,name}, defaultPriority, isActive }
// CommitteeMember = Actor-with-id { id, name, designation, role }

// TicketListItem  (complainant caller omits "complainant")
{ "id","ticketNumber","subject",
  "category":{"id","name"}, "committee":{"id","code","name"},
  "status","priority",
  "complainant":{"name","designation"},          // COMMITTEE_FACULTY: + id,email,phone,department,institutionalId
  "assignee": Actor | null,
  "createdAt","updatedAt","lastActivityAt" }
// ADMIN list item (metadata only): { id,ticketNumber,category,committee,status,priority,createdAt,updatedAt }

// TicketDetail = TicketListItem + 
{ "description",
  "resolution": { "summary","resolvedBy":Actor,"resolvedAt" } | null,
  "closedAt": null, "reopenCount": 0,
  "feedback": { "rating","comment","submittedAt" } | null,
  "attachments": [Attachment],
  "actions": {
    "allowedTransitions": [ { "toStatus":"WAITING_FOR_INFORMATION", "requires":["reason"] } ],   // requires ⊆ ["reason","resolutionSummary"]
    "canAssign":false, "canChangePriority":false,
    "canPostPublicReply":true, "canPostInternalNote":false,
    "canUploadAttachment":true, "canSubmitFeedback":false } }

// Message   { id, ticketId, sender:Actor, isComplainant, body, isInternal, createdAt }
// Attachment{ id, originalName, mimeType, sizeBytes, isInternal?, uploadedBy:Actor, createdAt }   // isInternal only for committee callers
// HistoryEntry (ascending by "at")
{ "type":"STATUS_CHANGE","at","actor":Actor,"fromStatus","toStatus","reason" }
{ "type":"ASSIGNMENT","at","actor":Actor,"assignedTo":Actor,"note" }
// Summary { total, byStatus:{OPEN,UNDER_REVIEW,ASSIGNED,IN_PROGRESS,WAITING_FOR_INFORMATION,RESOLVED,CLOSED,REOPENED (all zero-filled)}, unassigned }
// AuditLog { id, actor:{id,name,role}|null, actorRole, action, targetType, targetId, beforeState, afterState, metadata, ipAddress, createdAt }
// AdminStats { tickets:{total,byStatus,byPriority,byCommittee:[{committeeId,code,name,count}]}, users:{active,inactive,byRole} }
```
`unassigned` = tickets with `currentAssigneeId:null` and status ∈ `OPEN, UNDER_REVIEW, REOPENED`.

### D.2 Endpoint additions / query params (on top of `03 §3.2`)
| Endpoint | Roles | Notes |
|---|---|---|
| `GET /tickets` | per 03 | Params: `page,limit,status` (CSV), `priority` (CSV), `categoryId`, `committeeId` (must be in caller scope), `assignedToMe=true` (committee), `scope=active\|resolved` (complainant: active = not RESOLVED/CLOSED) |
| `GET /tickets/summary` | complainants, committee | Caller-scoped `Summary`; accepts `committeeId` |
| `GET /committees/:committeeId/members` | `COMMITTEE_FACULTY` (own committee), `ADMIN` | Active members → `CommitteeMember[]` |
| `GET /categories?includeInactive=true` | `ADMIN` only honoured | others always active-only |
| `POST /tickets/:id/messages` | per 03 | body `{ body, isInternal? }` |
| `POST /tickets/:id/assignments` | `COMMITTEE_FACULTY` | body `{ assignedToId, note? }` |
| `PATCH /tickets/:id/priority` | `COMMITTEE_FACULTY` | body `{ priority }` |
| `POST /tickets/:id/transitions` | per 03 | body `{ toStatus, reason?, resolutionSummary? }` |
| `GET /health` (at `/api/health`) | public | `{ success:true, data:{ status:"ok", uptime } }` |

### D.3 Policy functions (single source of truth, in `modules/tickets/ticket.policy.js`)
`canViewTicket`, `canPostMessage(user,ticket,isInternal)`, `canUpload`, `canAssign`, `canChangePriority`, `allowedTransitions(user,ticket)`, `canSubmitFeedback`. The `actions` block of the detail DTO is built **only** from these. Other modules call them via `tickets` public interface.

### D.4 Additional error codes (extend `03 §3.6`)
| HTTP | Code | When |
|---|---|---|
| 400 | `AUTH_CURRENT_PASSWORD_INCORRECT` | wrong `currentPassword` |
| 400 | `ASSIGNEE_INVALID` | assignee inactive / not in ticket's committee / wrong role |
| 400 | `CATEGORY_INACTIVE` | creating ticket in inactive category |
| 404 | `ROUTE_NOT_FOUND` | unknown route |
| 409 | `TICKET_CLOSED` | message/upload on CLOSED ticket |
| 409 | `CATEGORY_DUPLICATE` | category name exists |
| 409 | `USER_SELF_DEACTIVATION_FORBIDDEN` | admin deactivates self |
| 409 | `ADMIN_LAST_ACTIVE_PROTECTED` | would remove the last active admin |

### D.5 Audit action catalogue (`constants/auditActions.js`)
`AUTH_LOGIN_SUCCESS, AUTH_LOGIN_FAILED, AUTH_LOGOUT, AUTH_PASSWORD_CHANGED, USER_CREATED, USER_UPDATED, USER_DEACTIVATED, USER_REACTIVATED, USER_PASSWORD_RESET, CATEGORY_CREATED, CATEGORY_UPDATED, TICKET_CREATED, TICKET_ASSIGNED, TICKET_STATUS_CHANGED, TICKET_PRIORITY_CHANGED, TICKET_AUTO_CLOSED, TICKET_FEEDBACK_SUBMITTED, MESSAGE_POSTED, ATTACHMENT_UPLOADED`. Message/attachment events use `targetType:'TICKET'` + `metadata:{messageId|attachmentIds,isInternal}`.
