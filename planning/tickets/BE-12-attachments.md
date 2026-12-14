# BE-12 — Attachments (upload / secure download)
**Side:** Backend · **Blocked by:** BE-08

## Slice outcome
Authorized users upload up to 3 PDF/JPEG/PNG files (≤5 MB) to a ticket; files live outside any public folder and are streamed only through an authenticated, visibility-checked endpoint. Ticket detail lists visible attachments.

## Read before starting
`state.md` · Addendum D-02 (magic bytes), D-13, D-19, D-20, D.1 (`Attachment`) · Spec `01` §1.3.4 · `02` §2.2.9 · `03` §3.2.4, §3.5 (attachments), §3.6 (413/415) · `00` §2 (storage rule)

## Scope
`modules/conversations/` (attachments part): `Attachment` model, `upload.middleware` (multer diskStorage, field `files`, limits from env), `shared`-free magic-byte helper `fileSignature.js`, `conversations.upload`, `conversations.openForDownload`, routes `POST /tickets/:ticketId/attachments`, `GET /attachments/:attachmentId`; extend `tickets` detail DTO via a `tickets` hook `attachListProvider` **or** have `tickets.getById` call `conversations.listVisibleAttachments(user,ticket)` — choose the latter (conversations exposes it in `index.js`; tickets → conversations dependency is allowed **only** for this one function; record it in Interface Registry).

## Acceptance criteria
- [x] Upload 1–3 valid files ⇒ `201 [Attachment]`; stored at `UPLOAD_DIR/YYYY/MM/<uuid>.<ext>`; DB stores `storedName`, `storagePath` (`select:false`), `mimeType`, `sizeBytes`.
- [x] >3 files or >5 MB ⇒ `413 FILE_SIZE_EXCEEDED`; wrong MIME **or** magic-byte mismatch (e.g. `.png` containing text) ⇒ `415 FILE_TYPE_NOT_ALLOWED`; in all failures **no file remains on disk** (test lists dir).
- [x] Permissions: owner complainant (own, status ≠ CLOSED, `isInternal` forced false); `COMMITTEE_FACULTY` any committee ticket (may set `isInternal=true`); `COMMITTEE_STUDENT` only on assigned tickets; ADMIN/others ⇒ `403`; CLOSED ⇒ `409 TICKET_CLOSED`.
- [x] Download: requires auth + ticket access; internal attachment to complainant ⇒ `403 INTERNAL_NOTE_FORBIDDEN`; unknown ⇒ `404`; headers `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, correct `Content-Type`; streamed with `fs.createReadStream`; missing file on disk ⇒ `404` + error log.
- [x] Client filename never influences disk path (path-traversal test with `../../x.pdf`).
- [x] Ticket detail `attachments[]` visibility-filtered; `isInternal` field only for committee callers; `uploadedBy` masked per D-19.
- [x] Audit `ATTACHMENT_UPLOADED` (`metadata{attachmentIds}`); `lastActivityAt` bumped.
- [x] `uploads/` is gitignored and not served statically.

## Files touched
`modules/conversations/*`, `modules/tickets/ticket.service.js` (one call), `.gitignore`, tests (use temp `UPLOAD_DIR`).
