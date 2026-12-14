# FE-10 — Admin categories panel
**Side:** Frontend · **Blocked by:** FE-09, BE-05

## Slice outcome
ADMIN lists (including inactive), creates, edits and (de)activates grievance categories mapped to the 4 committees.

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.1, §4.2, **§4.4 Page 6** (panel pattern) · Addendum D-12 (committees are seed-managed), D.1 (`Category`), D.4

## Scope
`pages/admin/panels/CategoriesPanel.jsx`, `CategoryFormDialog.jsx`, register in `adminPanels.js` (replace stub), `api/admin.api.js` (categories) / `api/catalog.api.js`.

## Acceptance criteria
- [x] Table ≤6 columns (Name, Committee, Default Priority, Status, Description (truncated), Actions); inactive rows shown with muted text + "Inactive" label.
- [x] Create: name, committee select (4 committees), default priority, description; `CATEGORY_DUPLICATE` mapped to name field.
- [x] Edit name/priority/description; toggle active with confirm; changes reflected immediately.
- [x] No UI for creating/editing committees (documented in a code comment citing D-12).
- [x] RTL tests: list includes inactive, create error mapping, toggle active.

## Files touched
`frontend/src/pages/admin/panels/*`, `pages/admin/adminPanels.js`, `api/*`.
