# FE-11 — Admin audit logs & overview panels
**Side:** Frontend · **Blocked by:** FE-09, BE-13

## Slice outcome
ADMIN reviews immutable audit logs (filter + CSV export) and a System Stats overview.

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.4 **Page 6** (incl. "Audit Logs Tab View") · Addendum D-18, D-21, D.1 (`AuditLog`, `AdminStats`), D.5

## Scope
`pages/admin/panels/{AuditLogsPanel,OverviewPanel}.jsx`, register in `adminPanels.js`, `api/admin.api.js` (`auditLogs`, `exportAuditLogs`, `stats`), `utils/downloadBlob.js`.

## Acceptance criteria
- [ ] Audit panel: filter bar (Action Type dropdown from `AUDIT_ACTIONS` constant, Start/End date), read-only table ≤6 columns (Timestamp, Actor, Role, Action, Target, Details), pagination, "Details" expands before/after/metadata JSON in a `CalloutBox`.
- [ ] **No** edit/delete controls anywhere (test asserts absence of such buttons).
- [ ] `Export CSV` (44px, top-right) downloads via authenticated blob using server filename; shows notice when `X-Export-Truncated` is true.
- [ ] Overview: exactly 4 KPI cards (Total Grievances, Open/In-Progress, Resolved/Closed, Active Users) + small per-committee and per-status tables from `GET /admin/stats`; no ticket content displayed.
- [ ] Loading/error/empty states; IST timestamps.
- [ ] RTL tests: filters→params, export call, absence of mutate controls, KPI mapping.

## Files touched
`frontend/src/pages/admin/panels/*`, `adminPanels.js`, `api/admin.api.js`, `utils/downloadBlob.js`, `constants/auditActions.js`.
