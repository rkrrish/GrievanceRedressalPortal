# Resolve-with-0 — Grievance Redressal Portal (MERN Prototype)

Welcome to the **Resolve-with-0 Grievance Redressal Portal** specification repository. This project is a full-stack **MongoDB, Express.js, React.js, Node.js (MERN)** web application designed to manage institutional grievances through structured committee workflows, strict Role-Based Access Control (RBAC), and immutable audit trails.

---

## 1. How to Read These Specifications (Agent & Developer Guide)

If you are an engineer or AI coding agent tasked with implementing this application, **read the specification documents in exact numerical order** before generating code. Each document builds directly on the previous one:

1. **[`01-product-and-architecture.md`](./01-product-and-architecture.md)** — *Start Here*
   * Defines the problem scope, mandatory MERN stack, **5 user roles** (`STUDENT`, `FACULTY_STAFF`, `COMMITTEE_STUDENT`, `COMMITTEE_FACULTY`, `ADMIN`), the **4 institutional committees**, complainant privacy masking rules, JWT Access Token authentication flow, forced first-login password reset, local disk storage architecture, and `.env` setup.
2. **[`02-database-schema.md`](./02-database-schema.md)** — *Data Layer*
   * Defines all **10 Mongoose schemas** (`Users`, `Committees`, `Categories`, `Counters`, `Tickets`, `TicketMessages`, `TicketStatusHistory`, `TicketAssignments`, `Attachments`, `AuditLogs`), compound indexes, referenced data rules, and the Mongoose **immutability enforcement plugin**.
3. **[`03-api-workflows-and-validation.md`](./03-api-workflows-and-validation.md)** — *Backend API & Business Logic*
   * Defines the `/api/v1` REST endpoints, standard JSON response/error envelopes, end-to-end workflows, the **Finite State Machine (FSM)** status transition matrix, field-level validation rules, and the standardized HTTP error catalog.
4. **[`04-frontend-design-and-wireframes.md`](./04-frontend-design-and-wireframes.md)** — *Frontend UI/UX & React Architecture*
   * Defines the **Resolve-with-0** visual design system (navy headers, serif headings, dotted canvas, accent-topped cards), cognitive UX rules (Miller's Law, Fitts's Law), React directory structure, role-based navigation, and ASCII wireframes for every page.
5. **[`05-bootstrap-seed-guide.md`](./05-bootstrap-seed-guide.md)** — *Database Initialization*
   * Provides the exact specification and reference code for `npm run seed:init` to idempotently populate the 4 committees, 4 default categories, and 1 initial System Administrator account.

---

## 2. Critical Implementation Guardrails (Do Not Violate)

When generating backend or frontend code, enforce every rule below without exception:

* **Strict Prototype Scope:** Do **not** implement OAuth, Google/Microsoft SSO, OTP verification, email/SMS push notifications, or dummy demo user seeds. Authentication uses manually provisioned accounts with `POST /api/v1/auth/login` and JWT Bearer tokens.
* **Forced Temporary Password Reset:** Any user with `mustChangePassword: true` must be restricted by Express middleware (and React route guards) to only `/auth/me` and `/auth/change-password` until their password is updated.
* **Complainant Identity Masking:** When returning ticket data to `COMMITTEE_STUDENT` users, the backend DTO serializer **must strip** `email`, `phone`, `department`, `institutionalId`, and `userId`, exposing **only** `fullName` and `designation`.
* **Internal Note Isolation:** Messages and attachments marked `isInternal: true` must never be returned to `STUDENT` or `FACULTY_STAFF` users.
* **Append-Only Immutability:** `TicketMessages`, `TicketStatusHistory`, `TicketAssignments`, and `AuditLogs` must block all update and delete operations via Mongoose `pre` hooks.
* **Local Disk Storage Security:** Uploaded attachments (PDF, JPEG, PNG; max 5 MB; max 3 files) must be stored outside any public static folder (`./uploads/`) and streamed exclusively through the authenticated `GET /api/v1/attachments/:attachmentId` endpoint after magic-byte validation.
* **Lazy 7-Day Auto-Close:** On ticket read (`GET /api/v1/tickets/:ticketId`), if `status === 'RESOLVED'` and `Date.now() > resolvedAt + 7 days`, automatically transition the ticket to `CLOSED` and append a `TicketStatusHistory` record.

---

## 3. Recommended Implementation Sequence

Follow this step-by-step build order to stand up the working prototype cleanly:

### Phase 1: Backend Foundation & Database
1. Initialize `backend/` (`npm init -y`) and install dependencies: `express`, `mongoose`, `dotenv`, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `multer`, `zod` (or `joi`), `uuid`.
2. Create `backend/src/config/env.js` and `backend/src/config/db.js`.
3. Implement all 10 Mongoose models in `backend/src/models/` exactly as specified in `02-database-schema.md` (including `tokenVersion` on `User` and the `enforceImmutability` plugin).
4. Create and run `npm run seed:init` (`05-bootstrap-seed-guide.md`) to populate the 4 committees, 4 categories, and initial `ADMIN` account.

### Phase 2: Express Middlewares & REST API (`/api/v1`)
5. Implement `auth.middleware.js` (JWT verification, `isActive` check, `tokenVersion` match, `mustChangePassword` gate) and `rbac.middleware.js` (role & `committeeIds` scope checks).
6. Implement atomic ticket number generation (`GRV-YYYY-NNNNN`) via the `Counters` collection.
7. Build the Finite State Machine service (`03-api-workflows-and-validation.md`, Section 3.4) and DTO masking helper for `COMMITTEE_STUDENT`.
8. Implement routes for `/auth`, `/users`, `/committees`, `/categories`, `/tickets` (including `/messages`, `/attachments`, `/assignments`, `/transitions`, `/history`, `/feedback`), `/attachments/:attachmentId`, and `/admin` (`/users`, `/stats`, `/audit-logs`, `/audit-logs/export`).
9. Add the centralized error handler mapping `MulterError`, Mongoose `CastError`, and custom domain errors to the standard `{ success: false, error: { code, message, details } }` envelope.

### Phase 3: React.js Frontend (`Resolve-with-0` Portal)
10. Initialize `frontend/` with Vite + React (`npm create vite@latest frontend -- --template react`) and install `react-router-dom`, `axios`, and `lucide-react`.
11. Configure Google Fonts (`Merriweather` + `Inter`) and CSS variables matching the color palette in `04-frontend-design-and-wireframes.md`.
12. Build `AuthContext.jsx`, `axiosClient.js` (Bearer token interceptor + automatic `401` logout / `403 AUTH_PASSWORD_CHANGE_REQUIRED` redirect), and `ProtectedRoute.jsx`.
13. Implement the shared `InstitutionalHeader` and `InstitutionalFooter`, followed by the 6 core pages:
    * `LoginPage` & `ChangePasswordPage`
    * `ComplainantDashboard` & `NewGrievancePage`
    * `CommitteeDashboard`
    * `GrievanceDetailPage` (with role-adaptive action panel)
    * `AdminDashboard` (split-panel layout for Users, Categories, Audit Logs, and System Stats)

---

## 4. Verification Checklist Before Prototype Sign-Off

- [ ] `npm run seed:init` runs twice consecutively without errors or duplicate records.
- [ ] Initial `ADMIN` logs in and is forced to change temporary password before accessing `/admin`.
- [ ] `ADMIN` creates `STUDENT`, `FACULTY_STAFF`, `COMMITTEE_STUDENT`, and `COMMITTEE_FACULTY` users via UI.
- [ ] `STUDENT` submits a grievance under `Academic/Exam` and receives `GRV-2026-00001`.
- [ ] `COMMITTEE_STUDENT` views `GRV-2026-00001` and sees **only** the student's `fullName` and `designation` (no email/roll number), and cannot resolve the ticket.
- [ ] `COMMITTEE_FACULTY` posts an internal note (hidden from student), posts a public reply (visible to student), and resolves the ticket with a resolution summary.
- [ ] `ADMIN` views and exports immutable `AuditLogs` as CSV.