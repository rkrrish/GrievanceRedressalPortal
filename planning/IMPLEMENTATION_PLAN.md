# Implementation Plan — Resolve-with-0 Grievance Redressal Portal (MERN prototype)

*Version 1.0 · 2026-12-13 · Companion files: `state.md` (live ledger), `docs/00-review-and-decisions.md` (ADD, binding), `tickets/*` (work items).*

## 1. Goal & definition of "minimal working prototype"
The prototype is complete when the **sign-off checklist** (`docs/specs/00-master-guide.md` §4) passes in a browser against a freshly seeded database, plus: committee queue with masking, internal notes isolated, attachments secured, lazy auto-close, immutable audit export. Anything outside `01 §1.1` "Out-of-scope" stays out.

## 2. Planning outcome in one page
- **28 tickets** (15 backend, 13 frontend). Each is a **vertical slice** on one side only; every ticket lists blockers, spec files to read, acceptance criteria and tests.
- **Spec conflicts are resolved once**, in the ADD, so parallel agents cannot diverge (most critical: committee codes, `name` vs `fullName`, missing DTOs, forced-password-change/logout trap, audit-log privacy leak, immutability error mapping).
- **Missing pieces added** so the UI is buildable: DTO contract, list filters, KPI summary endpoint, committee-members endpoint, `actions` block (server-computed permissions), inactive-category listing, attachment embedding, CSV rules.

## 3. Architecture (summary of ADD D-10 / D-11)
```
repo/
├─ state.md  IMPLEMENTATION_PLAN.md  README.md
├─ docs/ { 00-review-and-decisions.md, specs/00…05, api-examples.http, ACCEPTANCE_REPORT.md }
├─ tickets/
├─ backend/   (Node 20, CommonJS, Express 4, Mongoose 8, Zod, Jest/Supertest)
│  └─ src/ config · constants · middlewares · shared · modules/{audit,users,auth,catalog,tickets,conversations,reporting} · routes/v1 · scripts
└─ frontend/  (Vite, React JS, react-router 6, axios, Vitest/RTL)
   └─ src/ api · context · components/{layout,ui,ticket} · pages/{auth,complainant,committee,shared,admin,profile} · hooks · utils · constants · styles
```

### 3.1 Backend: few deep modules, small interfaces
| Module | Owns | Public surface (only way in) |
|---|---|---|
| `audit` | `AuditLog`, redaction whitelist, query/export stream | `record`, `query`, `streamForExport` |
| `users` | `User`, admin management, profile, member lookups | `findById/ByEmail`, `createUser`, `updateSelf`, `bumpTokenVersion`, `setPassword`, `listCommitteeMembers`, `findPublicProfiles`, `countsForStats` |
| `auth` | login/logout/change-password/me, JWT, middleware | `router`, `authenticate`, `requireRole` |
| `catalog` | `Committee`, `Category` | `router`, `resolveCategoryForTicket`, `getCommitteeRefs` |
| **`tickets`** *(deepest)* | `Ticket`, `Counter`, `TicketStatusHistory`, `TicketAssignment`, FSM, **policy**, visibility, masking DTOs, auto-close, feedback | `router`, `loadTicketForUser`, `transition`, `getPolicy`, `autoCloseExpired`, `countsForStats` |
| `conversations` | `TicketMessage`, `Attachment`, storage, magic bytes | `router`, `listVisibleAttachments` |
| `reporting` | admin stats aggregation | `router` |

Rules: cross-module imports go through `index.js` only (ESLint-enforced, BE-00). Controllers thin, services pure of `req/res`. **One policy file** (`ticket.policy.js`) decides who may do what; the API exposes the result as `actions` so the React app never duplicates rules.

### 3.2 Request pipeline (BE-00 / BE-03)
`requestId → helmet → cors → global rateLimit → json → [authenticate: JWT → DB user → isActive → tokenVersion → mustChangePassword gate] → [requireRole / policy] → validate(Zod) → controller → service → (CAS update → append history → audit) → response envelope` ; errors → `notFound → errorHandler` (envelope + `requestId`).

### 3.3 Frontend structure
Shell (`AppLayout`) → `ProtectedRoute` → pages. `GrievanceDetailPage` exposes three **slots** (`ConversationSlot`, `ActionPanelSlot`, `AttachmentsSlot`) so FE-05/06/07/08 run in parallel without editing each other's files. Admin workspace uses a **panel registry** (`adminPanels.js`) so FE-10/FE-11 add panels without touching the shell.

## 4. Dependency graph
```
BE-00 ─ BE-01 ─ BE-02 ─ BE-03 ─┬─ BE-04 ──────────────┐
                               ├─ BE-05 ─┐            │
                               │         └─ BE-06 ─ BE-07 ─ BE-08 ─┬─ BE-09
                               │                                   ├─ BE-10
                               │                                   ├─ BE-11
                               │                                   └─ BE-12
                               └──────────────── BE-13 (needs BE-04, BE-06) ─── BE-14 (all BE)

FE-00 ─ FE-01(needs BE-03) ─┬─ FE-02 (BE-06) ─┐
                            ├─ FE-03 (BE-07)  ├─ FE-08 (also FE-04, BE-12)
                            ├─ FE-04 (BE-08) ─┼─ FE-05 (BE-11) · FE-06 (BE-10) · FE-07 (BE-05, BE-09)
                            └─ FE-09 (BE-04) ─┬─ FE-10 (BE-05)
                                              └─ FE-11 (BE-13)            ── FE-12 (all)
```

## 5. Delivery waves (max parallelism for multiple agents)
| Wave | Tickets (parallel within wave) | Exit condition |
|---|---|---|
| 0 | BE-00 ‖ FE-00 | API skeleton healthy; design system gallery renders |
| 1 | BE-01 → BE-02 → BE-03 | seed idempotent; login/logout/change-password works |
| 2 | BE-04 ‖ BE-05 ‖ FE-01 | admin can create users; sign-in UI works with role routing |
| 3 | BE-06 → BE-07 ; FE-09 (after BE-04) ; FE-02 (after BE-06) ; FE-03 (after BE-07) | tickets can be created and queued |
| 4 | BE-08 → {BE-09 ‖ BE-10 ‖ BE-11 ‖ BE-12} ; FE-04 ; FE-10 ; BE-13 → FE-11 | full workflow API |
| 5 | FE-05 ‖ FE-06 ‖ FE-07 ‖ FE-08 | complete UI |
| 6 | BE-14 → FE-12 | checklist signed off |

## 6. Conventions (all tickets)
- **Code style:** ESLint + Prettier (single quotes, semicolons, 100 cols). Files: backend `kebab/dot` (`ticket.service.js`), React components `PascalCase.jsx`. No default exports in backend; default export for React pages/components only.
- **Naming:** DTO fields exactly as ADD Part D. Enums only from `constants/`. No magic numbers (env or constants).
- **Errors:** throw `AppError(code)` from catalogue; never `res.status(...).json(...)` outside `response.js`/error middleware.
- **Testing:** every acceptance criterion maps to ≥1 automated test; IDs of criteria appear in test names (`BE-08 AC-4 …`).
- **Git:** one branch per ticket `ticket/<ID>`, commits prefixed `[<ID>]`, squash-merge only when the ticket is `DONE` in `state.md`.
- **Security defaults:** secrets only via env; never log passwords/tokens; uploads never served statically.
- **Definition of Done:** see `tickets/README.md` §7.

## 7. Risk register
| Risk | Mitigation |
|---|---|
| Parallel agents drift on field names / DTOs | ADD Part D is the sole contract; deep-scan masking tests; "forbidden identifiers" grep in BE-14 |
| Race conditions (ticket numbers, transitions, feedback) | CAS updates + race tests in BE-06/08/10 (no transactions on standalone Mongo — D-09) |
| Privacy leaks (masking, audit logs, admin) | Dedicated DTO layer, audit whitelist, admin 403 on content, scan tests |
| Frontend re-implements business rules | Server `actions` block; FE tests use fixtures of `actions` |
| Merge conflicts on `GrievanceDetailPage` / `adminPanels` | Slot + registry pattern; one-line wiring only |
| Standalone vs replica-set Mongo | Prototype avoids transactions by design; revisit before production |
| Scope creep (notifications, SSO…) | state.md §10 guardrail card |

## 8. Open items for the product owner (non-blocking; defaults chosen in ADD)
1. Confirm D-12: ADMIN can never read ticket text (default: yes).
2. Confirm D-13: COMMITTEE_STUDENT public replies only on tickets assigned to them (default: yes).
3. Confirm D-15: complainants can only raise, not lower, the category default priority (default: yes).
4. Confirm D-10 deviation: feature-module backend layout instead of the layer-based tree in spec `01 §1.3.2` (default: modules).
5. Confirm D-14.3: faculty can no longer manually close; only complainant or auto-close (default: yes).

## 9. Repository bootstrap (human, once)
```
git init grievance-portal && cd grievance-portal
# copy this pack: state.md, IMPLEMENTATION_PLAN.md, docs/, tickets/
mkdir backend frontend
```
Then start two sessions: one on `BE-00`, one on `FE-00` (each told: "Read state.md first").
