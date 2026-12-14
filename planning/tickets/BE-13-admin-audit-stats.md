# BE-13 — Admin audit-log query/export & system stats
**Side:** Backend · **Blocked by:** BE-04, BE-06

## Slice outcome
ADMIN can browse/filter immutable audit logs, export them (CSV/JSON), and read aggregate system statistics without seeing ticket content.

## Read before starting
`state.md` · Addendum D-18, D-21, D.1 (`AuditLog`, `AdminStats`), D.5 · Spec `03` §3.2.5 · `02` §2.3

## Contract
`GET /admin/audit-logs?action&actorId&targetType&from&to&page&limit` · `GET /admin/audit-logs/export?format=csv|json&…same filters` · `GET /admin/stats`. All `ADMIN` only. No PUT/PATCH/DELETE exist (test: they return `404 ROUTE_NOT_FOUND`).
New module `modules/reporting/` (stats aggregation; may query via `tickets`/`users` public count functions — add `tickets.countsForStats()` and `users.countsForStats()` to their interfaces).

## Acceptance criteria
- [x] List filters combine; `from/to` ISO dates inclusive; newest first; `actor` populated as `{id,name,role}`.
- [x] Export honors same filters, cap 10,000, `X-Export-Truncated` header, CSV per D-21 (BOM, quoting, formula-injection prefix, filename header). JSON export is an array of `AuditLog`.
- [x] `/admin/stats` ⇒ `AdminStats` shape with zero-filled `byStatus`/`byPriority`, per-committee counts, user active/inactive/by-role.
- [x] Non-admin (any other role) ⇒ `403 RBAC_FORBIDDEN` on all three.
- [x] Audit rows produced by earlier tickets are visible; **no row contains** `subject`, `description`, `body`, `passwordHash` (scan test over rows produced by a scripted mini-scenario).
- [x] Exporting writes **no** audit row mutation; export itself is not audited (keep logs append-only and noise-free).

## Files touched
`modules/audit/*`, `modules/reporting/*`, `modules/tickets/index.js`, `modules/users/index.js`, tests.
