# 1. Product Requirements, System Architecture & Roles Specification
## College Student Grievance Redressal System (MERN Prototype)

---

## 1.1 Purpose & Scope

### Purpose
Build a centralized, auditable **College Grievance Redressal System** that allows students, faculty, and staff to submit grievances and track their resolution through structured departmental committees. The initial prototype replaces informal email, paper, and walk-in tracking with a strictly role-controlled workflow.

### Technology Stack (Mandatory)
* **Database:** MongoDB (v6+) with Mongoose ODM
* **Backend Framework:** Express.js (v4+) running on Node.js (v20 LTS)
* **Frontend Framework:** React.js (Single Page Application communicating via REST/JSON)
* **Authentication & Security:** JWT Access Tokens (`Authorization: Bearer <token>`), `bcryptjs` / `argon2` password hashing, `helmet`, `cors`, `express-rate-limit`
* **File Storage:** Local disk storage (`uploads/` directory outside public web root) via `multer`

### Initial Prototype Scope (In-Scope)
* Manually provisioned user accounts by System Administrator.
* Email + password login (`POST /api/v1/auth/login`) with JWT Access Tokens and forced temporary password change on first login.
* Five-role RBAC system (`STUDENT`, `FACULTY_STAFF`, `COMMITTEE_STUDENT`, `COMMITTEE_FACULTY`, `ADMIN`).
* Four institutional committees with dedicated categories: **Academic/Exam**, **General**, **Ragging**, and **Accounts**.
* Grievance submission, unique atomic reference number generation (`GRV-YYYY-NNNNN`), file attachment uploads, committee assignment, status transitions, public replies, internal committee notes, resolution summary, feedback, and policy-governed reopening.
* Complainant privacy masking for `COMMITTEE_STUDENT` members (exposing only complainant `name` and `designation`).
* Immutable audit logging and status history tracking.

### Excluded from Initial Prototype (Out-of-Scope / Deferred)
* OAuth (Google/Microsoft), Institutional SSO, and College ERP/SIS integrations.
* Email, SMS, or push notifications and OTP verification workflows.
* Automated ticket routing rules, holiday/business-hour SLA calendars, and AI classification.
* Native mobile applications and multi-campus tenancy.

---

## 1.2 User Roles, Committees & Permissions

The system enforces a strict **5-Role Model**. Every user account is assigned one primary role at creation.

| Role Code | Display Name | Description & Responsibilities |
| :--- | :--- | :--- |
| `STUDENT` | Student | Primary complainant role for enrolled students. Submits grievances, uploads evidence, replies to committee queries, views resolution, submits feedback, and requests reopening within policy. |
| `FACULTY_STAFF` | Faculty / Staff | Complainant role for teaching faculty, administrative staff, lab assistants, or other institutional designations. Raises institutional/workplace grievances and tracks own submissions. |
| `COMMITTEE_STUDENT` | Redressal Committee Member (Student) | Authorized student representative assigned to one or more of the 4 committees. Reviews grievances within their committee scope, adds internal observations/notes, posts authorized public replies, and recommends resolutions. **Cannot** resolve/close grievances and **only sees complainant's `name` and `designation`**. |
| `COMMITTEE_FACULTY` | Redressal Committee Member (Faculty) | Authorized faculty member assigned to one or more of the 4 committees. Reviews committee grievances, assigns/reassigns cases to committee members, updates priority, posts public replies/internal notes, transitions workflow states, records final resolution, and reopens justified cases. |
| `ADMIN` | System Administrator (also Auditor) | Manages user accounts, roles, committees, categories, and system configuration. Views system-wide metadata metrics and exports **immutable** audit logs. Does not routinely handle or resolve grievances unless granted explicit requester privileges. |

### 1.2.1 Institutional Committees & Categories

The initial prototype is pre-configured with **4 core committees**, each governing its corresponding grievance category:

| Committee Code | Committee Name | Default Category Name | Scope & Purpose |
| :--- | :--- | :--- | :--- |
| `COMM_ACAD` | Academic & Examination Committee | `Academic/Exam` | Course registration, grading disputes, exam scheduling, attendance discrepancies, syllabus/faculty academic issues. |
| `COMM_GEN` | General Grievance Committee | `General` | Campus facilities, hostel, transport, library, IT infrastructure, canteen, and general administrative complaints. |
| `COMM_RAG` | Anti-Ragging Committee | `Ragging` | Urgent complaints regarding harassment, bullying, ragging, or student safety violations. |
| `COMM_ACC` | Accounts & Finance Committee | `Accounts` | Tuition fee discrepancies, scholarship disbursements, caution deposit refunds, fine disputes, and billing receipts. |

* **Committee Membership:** Users with `COMMITTEE_STUDENT` or `COMMITTEE_FACULTY` roles are linked to one or more `committeeId` references in their user profile. They can only access grievances mapped to their assigned `committeeId`(s).

### 1.2.2 Complainant Privacy Rule (Student Committee Members)
To prevent peer bias and protect sensitive personal data while maintaining context:
* When a user with role `COMMITTEE_STUDENT` fetches a grievance (`GET /api/v1/tickets` or `GET /api/v1/tickets/:ticketId`), the backend **must strip** sensitive complainant fields (`email`, `phone`, `department`, `rollNumber`/`employeeId`, `userId`).
* Only the complainant's **`name`** and **`designation`** (e.g., `"Student"`, `"Assistant Professor"`, `"Lab Staff"`) are included in the serialized response.
* `COMMITTEE_FACULTY` members receive full complainant profile details necessary for investigation and resolution.

### 1.2.3 Role-Permission Matrix

| Capability / Action | `STUDENT` | `FACULTY_STAFF` | `COMMITTEE_STUDENT` | `COMMITTEE_FACULTY` | `ADMIN` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Login & Change Password | Yes | Yes | Yes | Yes | Yes |
| View / Update Own Profile | Yes | Yes | Yes | Yes | Yes |
| Create Grievance | Yes | Yes | No (Default) | No (Default) | No (Default) |
| View Own Grievances | Yes | Yes | Yes | Yes | Yes |
| View Committee Grievances | No | No | Yes (Masked identity) | Yes (Full identity) | Metadata only |
| Upload Attachments | Yes (Own open cases) | Yes (Own open cases) | Yes (Assigned cases) | Yes (Committee cases) | No |
| Post Public Replies | Yes (Own cases) | Yes (Own cases) | Yes (Assigned cases) | Yes (Committee cases) | No |
| Add Internal Committee Notes | No | No | Yes (Committee cases) | Yes (Committee cases) | No |
| Assign / Reassign Grievances | No | No | No | Yes (Committee cases) | No |
| Change Grievance Priority | No | No | No | Yes (Committee cases) | No |
| Transition Status (Workflow) | Reopen / Close confirm | Reopen / Close confirm | Limited (`IN_PROGRESS`, `WAITING_FOR_INFORMATION`) | Yes (All valid transitions) | No |
| Resolve Grievance | No | No | No (Recommend via note) | Yes | No |
| Submit Post-Resolution Feedback | Yes (Own resolved) | Yes (Own resolved) | No | No | No |
| Manage Users & Roles | No | No | No | No | Yes |
| Manage Committees & Categories | No | No | No | No | Yes |
| View & Export Audit Logs | No | No | No | No | Yes (Read-only) |

---

## 1.3 System Architecture

### 1.3.1 High-Level MERN Architecture

```text
+-------------------------------------------------------------------+
|                        React.js Frontend                          |
|  (SPA Client • Role-Based Views • Axios Bearer Token Interceptor) |
+---------------------------------+---------------------------------+
                                  | HTTPS / REST JSON (/api/v1)
                                  v
+-------------------------------------------------------------------+
|                     Express.js / Node.js API                      |
|                                                                   |
|  1. Global Middleware: Helmet, CORS, RateLimiter, JSON Parser     |
|  2. Auth Middleware:   Verify JWT -> Load Active User -> Check    |
|                        `mustChangePassword` flag                  |
|  3. RBAC Middleware:   Role & Committee Scope Enforcement         |
|  4. Validation Layer:  Joi / Zod Request Schema Validation        |
|  5. Controllers:       HTTP Request/Response Mapping              |
|  6. Service Layer:     State Machine, Masking DTOs, Audit Writer  |
+----------------+---------------------------------+----------------+
                 |                                 |
                 v                                 v
+---------------------------------+ +-------------------------------+
|        MongoDB Database         | |     Local Disk Storage        |
|  (Mongoose ODM • Collections &  | |  (./uploads/<year>/<month>/   |
|   Immutable Audit/History Logs) | |   Streamed via Auth Endpoint) |
+---------------------------------+ +-------------------------------+
```

### 1.3.2 Backend Directory Structure

```text
backend/
├── src/
│   ├── config/
│   │   ├── db.js                 # MongoDB connection & index sync
│   │   └── env.js                # Validated environment variables
│   ├── constants/
│   │   ├── roles.js              # Role enums & permissions
│   │   ├── ticketStatus.js       # Status enums & FSM transition map
│   │   └── errorCodes.js         # Standardized API error definitions
│   ├── middlewares/
│   │   ├── auth.middleware.js    # JWT verification & active account check
│   │   ├── rbac.middleware.js    # Role & committee scope guards
│   │   ├── upload.middleware.js  # Multer local disk config & MIME filter
│   │   ├── validate.middleware.js# Zod/Joi schema validation wrapper
│   │   └── error.middleware.js   # Centralized error formatter
│   ├── models/                   # Mongoose schemas (9 collections)
│   ├── controllers/              # Thin HTTP handlers
│   ├── services/                 # Business logic, FSM, DTO masking, Audit
│   ├── routes/v1/                # Modular Express routers (/api/v1/...)
│   ├── utils/                    # Atomic counter, password hash, logger
│   └── app.js                    # Express app assembly
├── uploads/                      # Local file storage (gitignored, non-public)
└── server.js                     # Entry point
```

### 1.3.3 Authentication & JWT Access Strategy

1. **Account Provisioning:** The Administrator creates an account via `POST /api/v1/admin/users` with a temporary password. The backend hashes the password using `bcryptjs` (salt rounds: `12`) and sets `mustChangePassword: true` and `isActive: true`.
2. **Login Flow (`POST /api/v1/auth/login`):**
   * Rate-limited to **10 requests per 15 minutes** per IP to prevent brute-force attacks.
   * Validates `email` and `password` against `passwordHash` and verifies `isActive === true`.
   * Issues a signed **JWT Access Token** (`HS256`, expiry `8h`) containing `{ sub: user._id, role: user.role, tokenVersion: user.tokenVersion }`.
   * Returns `{ accessToken, expiresIn, user: { id, name, email, role, designation, committeeIds, mustChangePassword } }`.
3. **Forced Temporary Password Reset:**
   * If `user.mustChangePassword === true`, the authentication middleware blocks access to all protected routes **except** `GET /api/v1/auth/me` and `POST /api/v1/auth/change-password`, returning `403 Forbidden` (`AUTH_PASSWORD_CHANGE_REQUIRED`).
   * Once the user sets a new password via `POST /api/v1/auth/change-password`, `mustChangePassword` becomes `false`, `tokenVersion` increments (invalidating old tokens), and a fresh JWT Access Token is issued.
4. **Logout & Revocation:**
   * `POST /api/v1/auth/logout` increments `user.tokenVersion` in MongoDB, immediately invalidating the current JWT on subsequent middleware checks. Similarly, deactivating a user (`isActive: false`) immediately blocks all requests.

### 1.3.4 Local Disk File Storage Architecture

* Uploaded files are **never** placed inside a static `public/` folder. They are saved to `process.env.UPLOAD_DIR` (e.g., `./uploads/2026/12/<uuid>.<ext>`) using `multer.diskStorage`.
* Only metadata (`originalName`, `storedName`, `storagePath`, `mimeType`, `sizeBytes`, `uploadedBy`) is stored in MongoDB's `Attachments` collection.
* File retrieval occurs exclusively via `GET /api/v1/attachments/:attachmentId`, which verifies JWT authentication, checks ticket access authorization, sets `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`, and streams the file from disk using `fs.createReadStream`.

### 1.3.5 Required Environment Variables (`.env`)

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://localhost:27017/grievance_redressal_db
JWT_SECRET=replace_with_64_char_random_hex_secret
JWT_EXPIRES_IN=8h
CORS_ORIGIN=http://localhost:5173
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_BYTES=5242880
MAX_FILES_PER_UPLOAD=3
REOPEN_WINDOW_DAYS=7
MAX_REOPENS_ALLOWED=2
```