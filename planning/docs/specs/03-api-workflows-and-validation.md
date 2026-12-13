# 3. REST API Specifications, State Machine, Validations & Error Catalog
## College Student Grievance Redressal System

---

## 3.1 API Conventions & Standard Envelopes

* **Base URL:** `/api/v1`
* **Content-Type:** `application/json` (except `multipart/form-data` for attachment uploads and binary streams for attachment downloads).
* **Authentication Header:** `Authorization: Bearer <accessToken>` on all protected routes.
* **Timestamps:** ISO 8601 UTC (`2026-12-13T16:04:00.000Z`).

### Standard Success Envelope
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 45,
    "totalPages": 3
  }
}
```

### Standard Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [
      { "field": "subject", "message": "Subject must be at least 10 characters." }
    ],
    "requestId": "req_8f92a1b4"
  }
}
```

---

## 3.2 Complete REST API Endpoint Catalogue

### 3.2.1 Authentication & Profile (`/auth` & `/users`)

| Method | Endpoint | Allowed Roles | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Public | Authenticates `email` + `password`. Returns `accessToken` and user profile. Sets `mustChangePassword` flag if temporary password is active. |
| `POST` | `/auth/change-password` | All Authenticated | Changes password (`currentPassword`, `newPassword`). Clears `mustChangePassword: false`, increments `tokenVersion`, returns new `accessToken`. |
| `POST` | `/auth/logout` | All Authenticated | Increments `tokenVersion` to invalidate current JWT. Returns `204 No Content`. |
| `GET` | `/auth/me` | All Authenticated | Returns current user's profile, role, designation, and assigned `committeeIds`. |
| `PATCH` | `/users/me` | All Authenticated | Updates own permitted profile fields (`phone`, `department`). Cannot modify `role`, `email`, or `isActive`. |

### 3.2.2 Committees & Categories (`/committees` & `/categories`)

| Method | Endpoint | Allowed Roles | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/committees` | All Authenticated | Lists the 4 committees (`COMM_ACAD`, `COMM_GEN`, `COMM_RAG`, `COMM_ACC`). |
| `GET` | `/categories` | All Authenticated | Lists active categories (`Academic/Exam`, `General`, `Ragging`, `Accounts`) with mapped `committeeId`. |
| `POST` | `/categories` | `ADMIN` | Creates a new grievance category mapped to one of the 4 committees. |
| `PATCH` | `/categories/:categoryId` | `ADMIN` | Updates category name, default priority, or active status. |

### 3.2.3 Grievances / Tickets (`/tickets`)

| Method | Endpoint | Allowed Roles | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/tickets` | `STUDENT`, `FACULTY_STAFF` | Creates a new grievance, generates atomic `GRV-YYYY-NNNNN`, sets status `OPEN`, logs initial `TicketStatusHistory` and `AuditLog`. |
| `GET` | `/tickets` | All Authenticated | Lists paginated tickets filtered by caller's role scope:<br>• `STUDENT` / `FACULTY_STAFF`: `requesterId === user._id`<br>• `COMMITTEE_STUDENT`: `committeeId IN user.committeeIds` (complainant identity masked to `name` + `designation`)<br>• `COMMITTEE_FACULTY`: `committeeId IN user.committeeIds` (full complainant details)<br>• `ADMIN`: Metadata list only (`subject` & `description` omitted for privacy) |
| `GET` | `/tickets/:ticketId` | Scope-authorized | Fetches full ticket detail. Applies complainant identity masking if caller is `COMMITTEE_STUDENT`. Blocks `ADMIN` from reading confidential description/messages unless explicitly permitted. |
| `PATCH` | `/tickets/:ticketId/priority` | `COMMITTEE_FACULTY` | Updates ticket priority (`LOW`, `MEDIUM`, `HIGH`, `URGENT`) within committee scope and writes `AuditLog`. |
| `POST` | `/tickets/:ticketId/assignments` | `COMMITTEE_FACULTY` | Assigns or reassigns ticket to a `COMMITTEE_STUDENT` or `COMMITTEE_FACULTY` belonging to the same `committeeId`. Transitions `OPEN`/`UNDER_REVIEW` to `ASSIGNED` if applicable. |
| `POST` | `/tickets/:ticketId/transitions` | `STUDENT`, `FACULTY_STAFF`, `COMMITTEE_STUDENT`, `COMMITTEE_FACULTY` | Executes a validated Finite State Machine (FSM) transition. Appends immutable `TicketStatusHistory` and `AuditLog`. |
| `GET` | `/tickets/:ticketId/history` | Scope-authorized | Returns chronological timeline of immutable `TicketStatusHistory` and `TicketAssignments`. |
| `POST` | `/tickets/:ticketId/feedback` | `STUDENT`, `FACULTY_STAFF` | Submits 1–5 rating and optional comment on own `RESOLVED` or `CLOSED` ticket (once per ticket). |

### 3.2.4 Messages & Local Disk Attachments (`/tickets/:ticketId/messages` & `/attachments`)

| Method | Endpoint | Allowed Roles | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/tickets/:ticketId/messages` | Scope-authorized | Lists messages for the ticket. **Automatically filters `isInternal: false`** when caller is `STUDENT` or `FACULTY_STAFF`. Masks sender identity if needed. |
| `POST` | `/tickets/:ticketId/messages` | Scope-authorized | Posts a message (`body`, `isInternal`). Complainants can only post `isInternal: false`. Committee members can post both public replies (`false`) and internal notes (`true`). |
| `POST` | `/tickets/:ticketId/attachments` | Scope-authorized | Uploads 1–3 files (`multipart/form-data`, field name `files`) to local disk (`./uploads/`). Validates MIME type and 5 MB limit. |
| `GET` | `/attachments/:attachmentId` | Scope-authorized | Verifies ticket access and `isInternal` visibility, then streams file from local disk. |

### 3.2.5 Administration & Auditing (`/admin`)

| Method | Endpoint | Allowed Roles | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/admin/users` | `ADMIN` | Lists/searches users by `name`, `email`, `role`, `committeeId`, or `isActive`. |
| `POST` | `/admin/users` | `ADMIN` | Manually creates a user account with temporary password (`mustChangePassword: true`), role, designation, and `committeeIds`. |
| `PATCH` | `/admin/users/:userId` | `ADMIN` | Updates user role, designation, `committeeIds`, or toggles `isActive` (increments `tokenVersion` on deactivation). |
| `POST` | `/admin/users/:userId/reset-password` | `ADMIN` | Sets a new temporary password, sets `mustChangePassword: true`, and increments `tokenVersion`. |
| `GET` | `/admin/stats` | `ADMIN` | Returns aggregate counts (total tickets by status, committee, priority, active user counts). |
| `GET` | `/admin/audit-logs` | `ADMIN` | Paginated read-only query of immutable `AuditLogs` filtered by `action`, `actorId`, `targetType`, and date range. |
| `GET` | `/admin/audit-logs/export` | `ADMIN` | Exports filtered `AuditLogs` as downloadable CSV or JSON. |

---

## 3.3 Core End-to-End API Workflows

### Flow A: Account Provisioning & Forced First-Login Password Reset
1. `ADMIN` calls `POST /api/v1/admin/users` with `{ name, email, temporaryPassword, role, designation, committeeIds }`.
2. Backend hashes `temporaryPassword`, saves `User` (`mustChangePassword: true`), and writes `USER_CREATED` to `AuditLogs`.
3. User calls `POST /api/v1/auth/login` -> receives `200 OK` with `{ accessToken, user: { mustChangePassword: true, ... } }`.
4. User calls `POST /api/v1/auth/change-password` with `{ currentPassword, newPassword }`.
5. Backend updates `passwordHash`, sets `mustChangePassword: false`, increments `tokenVersion`, writes `AUTH_PASSWORD_CHANGED` to `AuditLogs`, and returns a fresh `accessToken`.

### Flow B: Grievance Submission & Committee Privacy Masking
1. `STUDENT` calls `POST /api/v1/tickets` with `{ subject, description, categoryId, priority }`.
2. Backend looks up `categoryId`, resolves `committeeId` (e.g., `COMM_ACAD`), increments `Counters` (`ticket_2026`), generates `GRV-2026-00014`, saves `Ticket` (`status: 'OPEN'`), inserts initial `TicketStatusHistory`, and logs `TICKET_CREATED`.
3. `STUDENT` optionally calls `POST /api/v1/tickets/:ticketId/attachments` to attach supporting PDF/images.
4. A `COMMITTEE_STUDENT` belonging to `COMM_ACAD` calls `GET /api/v1/tickets/:ticketId`.
5. Backend verifies `user.committeeIds.includes(ticket.committeeId)` and runs `maskComplainantForStudentCommittee(ticket)`:
   ```json
   {
     "id": "675c...",
     "ticketNumber": "GRV-2026-00014",
     "subject": "Internal assessment marks discrepancy",
     "status": "OPEN",
     "complainant": {
       "name": "Aarav Sharma",
       "designation": "Student"
     }
   }
   ```
   *(All other complainant identifiers—email, roll number, phone, userId—are stripped).*

---

## 3.4 Finite State Machine (FSM) — Status Transition Matrix

All status changes must pass through `POST /api/v1/tickets/:ticketId/transitions` and are validated against the matrix below:

| Current Status (`fromStatus`) | Allowed Next Status (`toStatus`) | Authorized Roles | Required Payload / Business Preconditions |
| :--- | :--- | :--- | :--- |
| `OPEN` | `UNDER_REVIEW` | `COMMITTEE_FACULTY` | Committee member begins initial triage. |
| `OPEN` | `ASSIGNED` | `COMMITTEE_FACULTY` | Ticket must have `currentAssigneeId` set. |
| `UNDER_REVIEW` | `ASSIGNED` | `COMMITTEE_FACULTY` | Ticket must have `currentAssigneeId` set. |
| `ASSIGNED` | `IN_PROGRESS` | `COMMITTEE_STUDENT`, `COMMITTEE_FACULTY` | Assigned member starts investigation. |
| `IN_PROGRESS` | `WAITING_FOR_INFORMATION` | `COMMITTEE_STUDENT`, `COMMITTEE_FACULTY` | Requires `reason` explaining what clarification/document is needed from complainant. |
| `WAITING_FOR_INFORMATION` | `IN_PROGRESS` | `STUDENT`, `FACULTY_STAFF`, `COMMITTEE_FACULTY` | Triggered when complainant provides requested info/reply or faculty resumes work. |
| `IN_PROGRESS` | `RESOLVED` | `COMMITTEE_FACULTY` | **Mandatory:** `resolutionSummary` (min 20 chars). Sets `resolvedById` and `resolvedAt`. (`COMMITTEE_STUDENT` cannot trigger this). |
| `UNDER_REVIEW` | `RESOLVED` | `COMMITTEE_FACULTY` | **Mandatory:** `resolutionSummary` (for direct/duplicate resolution). |
| `RESOLVED` | `CLOSED` | `STUDENT`, `FACULTY_STAFF`, `COMMITTEE_FACULTY` | Complainant confirms satisfaction, or Faculty closes after `REOPEN_WINDOW_DAYS` (7 days) elapses. Sets `closedAt`. |
| `RESOLVED` | `REOPENED` | `STUDENT`, `FACULTY_STAFF`, `COMMITTEE_FACULTY` | **Preconditions:** `reason` (min 15 chars), `reopenCount < 2`, and current date $\le$ `resolvedAt + 7 days` (complainant). Increments `reopenCount`. |
| `REOPENED` | `IN_PROGRESS` | `COMMITTEE_FACULTY` | Faculty resumes investigation on reopened grievance. |
| `REOPENED` | `ASSIGNED` | `COMMITTEE_FACULTY` | Faculty reassigns reopened grievance to a committee member. |

*Any transition not explicitly listed in this table is rejected with `409 Conflict` (`TICKET_INVALID_TRANSITION`).*

---

## 3.5 Field-Level Validation Rules

| Domain / Endpoint | Field | Type | Validation Constraints |
| :--- | :--- | :--- | :--- |
| **Auth / User** | `email` | String | Valid email format, lowercase, unique across `users`, max 150 chars. |
| **Auth / User** | `password` / `newPassword` | String | 8–64 chars; must contain at least 1 uppercase, 1 lowercase, 1 number, and 1 special character. |
| **Auth / User** | `name` | String | Required, trimmed, 2–100 chars, alphabetic/spaces/dots only. |
| **Auth / User** | `role` | Enum | Must be one of `STUDENT`, `FACULTY_STAFF`, `COMMITTEE_STUDENT`, `COMMITTEE_FACULTY`, `ADMIN`. |
| **Auth / User** | `designation` | String | Required, 2–80 chars (e.g., `"Student"`, `"Professor"`, `"Lab Technician"`). |
| **Auth / User** | `committeeIds` | Array\<ObjectId\> | Required & non-empty if `role` is `COMMITTEE_STUDENT` or `COMMITTEE_FACULTY`; must be empty `[]` for other roles. |
| **Ticket Create** | `subject` | String | Required, trimmed, 10–150 chars. |
| **Ticket Create** | `description` | String | Required, trimmed, 20–5000 chars. |
| **Ticket Create** | `categoryId` | ObjectId | Required, must reference an existing `Category` where `isActive === true`. |
| **Ticket Create** | `priority` | Enum | Optional (defaults to category's `defaultPriority`); one of `LOW`, `MEDIUM`, `HIGH`, `URGENT`. |
| **Message Create** | `body` | String | Required, trimmed, 1–4000 chars. |
| **Message Create** | `isInternal` | Boolean | Required; forced to `false` (or rejected with `403` if `true`) for `STUDENT` and `FACULTY_STAFF`. |
| **Transition** | `toStatus` | Enum | Must be a valid target state from `ticket.status` per Section 3.4. |
| **Transition** | `resolutionSummary` | String | Required when `toStatus === 'RESOLVED'`; 20–3000 chars. |
| **Transition** | `reason` | String | Required when `toStatus` is `REOPENED` or `WAITING_FOR_INFORMATION`; 15–1000 chars. |
| **Feedback** | `rating` | Integer | Required, integer between `1` and `5`. |
| **Feedback** | `comment` | String | Optional, trimmed, max 1000 chars. |
| **Attachments** | `files` | Multipart | Max **3 files** per request; max **5 MB** (`5242880` bytes) per file; MIME & magic-byte allowlist: `application/pdf`, `image/jpeg`, `image/png`. |
| **Pagination** | `page` / `limit` | Integer | `page >= 1` (default `1`); `1 <= limit <= 50` (default `20`). |

---

## 3.6 Standardized Error Code Catalog

| HTTP Status | Error Code (`error.code`) | Trigger Condition |
| :--- | :--- | :--- |
| `400 Bad Request` | `VALIDATION_ERROR` | Request body, query params, or path ObjectId fails schema validation. |
| `400 Bad Request` | `MALFORMED_JSON` | Invalid JSON syntax in request payload. |
| `401 Unauthorized` | `AUTH_INVALID_CREDENTIALS` | Email not found or password hash mismatch during login. |
| `401 Unauthorized` | `AUTH_TOKEN_MISSING` | Missing or malformed `Authorization: Bearer <token>` header. |
| `401 Unauthorized` | `AUTH_TOKEN_EXPIRED` | JWT signature invalid, expired, or `tokenVersion` mismatch (logged out / reset). |
| `403 Forbidden` | `AUTH_ACCOUNT_DEACTIVATED` | User account has `isActive: false`. |
| `403 Forbidden` | `AUTH_PASSWORD_CHANGE_REQUIRED` | User with `mustChangePassword: true` attempts to access endpoints other than `/auth/me` or `/auth/change-password`. |
| `403 Forbidden` | `RBAC_FORBIDDEN` | User's role or `committeeIds` scope does not permit access to the requested resource or action. |
| `403 Forbidden` | `INTERNAL_NOTE_FORBIDDEN` | Complainant attempts to post `isInternal: true` or access an internal attachment. |
| `404 Not Found` | `RESOURCE_NOT_FOUND` | Requested ticket, user, category, or attachment ID does not exist. |
| `409 Conflict` | `DUPLICATE_EMAIL` | Admin attempts to create a user with an already registered email address. |
| `409 Conflict` | `TICKET_INVALID_TRANSITION` | Requested status change violates the Finite State Machine rules in Section 3.4. |
| `409 Conflict` | `TICKET_REOPEN_POLICY_VIOLATION` | Ticket reopen attempted after 7-day window expired or `reopenCount >= 2`. |
| `409 Conflict` | `FEEDBACK_ALREADY_SUBMITTED` | Complainant attempts to submit feedback more than once on a resolved ticket. |
| `409 Conflict` | `IMMUTABLE_RECORD` | Attempted modification or deletion of an `AuditLog` or `TicketStatusHistory` record. |
| `413 Payload Too Large` | `FILE_SIZE_EXCEEDED` | Uploaded file exceeds the 5 MB limit or exceeds 3 files per request. |
| `415 Unsupported Media Type` | `FILE_TYPE_NOT_ALLOWED` | Uploaded file is not a valid PDF, JPEG, or PNG. |
| `429 Too Many Requests` | `RATE_LIMIT_EXCEEDED` | Client exceeded rate limit (e.g., >10 login attempts per 15 minutes). |
| `500 Internal Server Error` | `INTERNAL_SERVER_ERROR` | Unhandled server or database exception (stack traces hidden in production). |