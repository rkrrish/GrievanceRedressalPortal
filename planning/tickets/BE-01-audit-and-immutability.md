# BE-01 — Audit module & immutability plugin
**Side:** Backend · **Blocked by:** BE-00

## Slice outcome
A deep `audit` module that other modules call with one function, backed by a tamper-resistant `AuditLog` model, plus the reusable `enforceImmutability` plugin proven by tests.

## Read before starting
`state.md` · Addendum D-05, D-06, D-08, D-18, D.5 · Spec `02` §2.2.10, §2.3 · `03` §3.6 (`IMMUTABLE_RECORD`)

## Scope
**In:** `shared/enforceImmutability.js` (D-08, throws `ImmutableRecordError`), `modules/audit/` (`audit.model.js` with `metadata` + indexes per D-07, `audit.service.js`, `index.js`), per-`targetType` state whitelist (D-18).
**Out:** HTTP endpoints for audit (BE-13).

## Public interface (`modules/audit/index.js`)
```
record({ actor|null, actorRole?, action, targetType, targetId?, before?, after?, metadata?, req? }) -> Promise<void>
query(filters, pagination) -> { items, total }          // used by BE-13
streamForExport(filters, cap) -> async iterator          // used by BE-13
```
`req` supplies `ipAddress` and `userAgent`. `action` must be in `AUDIT_ACTIONS`, `targetType` in enum — otherwise throw (developer error).

## Acceptance criteria
- [ ] `record()` persists a document; `before/after` are **filtered to the whitelist** for the `targetType` (test: passing `passwordHash`, `subject`, `body` ⇒ not stored).
- [ ] Unknown `action` ⇒ throws.
- [ ] Every blocked operation on `AuditLog` throws `ImmutableRecordError` (`409 IMMUTABLE_RECORD`): `updateOne, updateMany, findOneAndUpdate, findOneAndReplace, replaceOne, deleteOne (query + document), deleteMany, findOneAndDelete, save() on existing doc, bulkWrite with update/delete`. `create`/`insertMany` still work.
- [ ] Plugin is generic: a throw-away test schema proves it can be attached to any model.
- [ ] `actorId:null` ⇒ `actorRole:'SYSTEM'`.
- [ ] Indexes: `createdAt:-1`, `{action,createdAt:-1}`, `actorId`, `targetId` declared **once** (no duplicate-index warning in test output).

## Files touched
`shared/enforceImmutability.js`, `modules/audit/*`, `shared/AppError.js` (add `ImmutableRecordError`), tests.

## Handoff
Registry entry: audit public interface; list of immutable-plugin options.
