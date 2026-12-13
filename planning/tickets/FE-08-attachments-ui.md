# FE-08 — Attachments UI
**Side:** Frontend · **Blocked by:** FE-02, FE-04, BE-12

## Slice outcome
Users attach files when submitting a grievance, upload more from the detail page, and download attachments securely.

## Read before starting
`state.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.4 Page 3 ("Supporting Attachments") and Page 5 ("Attachments") wireframes · Addendum D-20 (two-step create & partial failure), D.1 (`Attachment`) · Spec `03` §3.5 (attachments)

## Scope
`components/ticket/{FileDropField,AttachmentList,AttachmentUploader}.jsx`; extend `NewGrievancePage` with optional files; fill `AttachmentsSlot`; `api/tickets.api.js` (`uploadAttachments`, `downloadAttachment` → authenticated blob + save via object URL).

## Acceptance criteria
- [ ] Client pre-validation: ≤3 files, ≤5 MB each, PDF/JPG/PNG; inline errors; list of chosen files with remove.
- [ ] New grievance: `POST /tickets` then `POST /tickets/:id/attachments`; if upload fails ⇒ navigate to the ticket with warning banner "Grievance submitted; attachments failed — retry below" (ticket is **not** recreated).
- [ ] Detail page: list of attachments (name, size, type, uploader, time); uploader shown iff `actions.canUploadAttachment`; committee callers get an "Internal (committee only)" checkbox only when allowed; internal attachments labelled.
- [ ] Download works with Bearer auth (blob), uses server filename; `403/404` handled with message.
- [ ] Server errors `413 FILE_SIZE_EXCEEDED` / `415 FILE_TYPE_NOT_ALLOWED` / `409 TICKET_CLOSED` surfaced inline.
- [ ] RTL tests: validation, partial-failure path, download invocation (mock), role-based internal checkbox.

## Files touched
`frontend/src/components/ticket/*`, `pages/complainant/NewGrievancePage.jsx`, `api/tickets.api.js`, `pages/shared/GrievanceDetailPage.jsx` (slot wiring).
