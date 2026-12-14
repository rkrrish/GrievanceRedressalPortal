# BE-05 — Catalog API & committee members
**Side:** Backend · **Blocked by:** BE-03

## Slice outcome
Authenticated users can list committees/active categories; ADMIN manages categories; committee faculty (and admin) can list their committee's members for assignment.

## Read before starting
`state.md` · Addendum D-03, D-12, D.1, D.2, D.4 · Spec `03` §3.2.2 · `02` §2.2.2–2.2.3 · `05` §5.3 (seed data to expect)

## Contract
`GET /committees` · `GET /categories[?includeInactive=true]` · `POST /categories` `{name,description?,committeeId,defaultPriority?}` · `PATCH /categories/:categoryId` `{name?,description?,defaultPriority?,isActive?}` · `GET /committees/:committeeId/members`.
`catalog/index.js` public: `resolveCategoryForTicket(categoryId) -> {category, committee}` (throws `CATEGORY_INACTIVE`/`RESOURCE_NOT_FOUND`), `getCommitteeRefs(ids)`.

## Acceptance criteria
- [x] After seed: `GET /committees` ⇒ 4 items; `GET /categories` ⇒ 4 active with `committee` ref.
- [x] Non-admin with `includeInactive=true` still gets active only; admin gets all.
- [x] `POST /categories` admin-only; duplicate name ⇒ `409 CATEGORY_DUPLICATE`; unknown committee ⇒ `400`; audit `CATEGORY_CREATED`.
- [x] `PATCH` toggles `isActive` and edits; audit `CATEGORY_UPDATED`; deactivating does not touch existing tickets.
- [x] `members`: `COMMITTEE_FACULTY` only for committees in own `committeeIds` (else `403 RBAC_FORBIDDEN`); `ADMIN` any; `COMMITTEE_STUDENT`/complainants ⇒ 403. Returns only **active** `COMMITTEE_STUDENT|FACULTY` users belonging to that committee, shape `CommitteeMember`, no email.
- [x] Unknown ids ⇒ `404 RESOURCE_NOT_FOUND`; malformed id ⇒ `400 VALIDATION_ERROR`.

## Files touched
`modules/catalog/*`, `modules/users/index.js` (add `listCommitteeMembers(committeeId)`), tests.
