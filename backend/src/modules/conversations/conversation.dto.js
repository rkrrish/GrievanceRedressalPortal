/**
 * Message and attachment response DTOs (ADD D.1 `Message`/`Attachment`, D-19).
 *
 * Actors are rendered through the central tickets `toActor`, so a
 * COMMITTEE_STUDENT caller receives the masked `{ name, designation, role }`
 * shape with no user id. `isComplainant` flags messages written by the ticket
 * requester, independent of masking. `isInternal` is only serialized for
 * committee callers (D.1/D-20).
 */
const { COMMITTEE_ROLES } = require('../../constants/roles');
const { toActor } = require('../tickets');

function idOf(value) {
  if (value == null) return null;
  if (typeof value === 'object') return String(value._id ?? value.id ?? value);
  return String(value);
}

function isoTimestamp(value) {
  if (!value) return null;
  return new Date(value).toISOString();
}

function toPlain(value) {
  if (value && typeof value.toObject === 'function') {
    return value.toObject();
  }
  return value || null;
}

/**
 * Map a TicketMessage document to the ADD D.1 Message DTO.
 *
 * @param {object} message populated TicketMessage document or plain object
 * @param {{viewerRole?: string, requesterId?: string}} [options] requesterId is
 *   the ticket complainant's id used for the `isComplainant` flag
 * @returns {object|null}
 */
function toMessage(message, { viewerRole, requesterId } = {}) {
  const raw = toPlain(message);
  if (!raw) return null;

  const senderId = idOf(raw.senderId);
  const senderSource =
    raw.senderId && typeof raw.senderId === 'object'
      ? { ...raw.senderId, role: raw.senderRole || raw.senderId.role }
      : raw.senderId;

  return {
    id: idOf(raw),
    ticketId: idOf(raw.ticketId),
    sender: toActor(senderSource, { viewerRole }),
    isComplainant: requesterId != null && senderId === String(requesterId),
    body: raw.body,
    isInternal: Boolean(raw.isInternal),
    createdAt: isoTimestamp(raw.createdAt),
  };
}

/**
 * Map an Attachment document to the ADD D.1 `Attachment` DTO.
 *
 * `isInternal` is only present for committee callers; `uploadedBy` goes through
 * `toActor`, so a COMMITTEE_STUDENT viewer gets the D-19 masked shape.
 *
 * @param {object} attachment populated Attachment document or plain object
 * @param {{viewerRole?: string}} [options]
 * @returns {object|null}
 */
function toAttachment(attachment, { viewerRole } = {}) {
  const raw = toPlain(attachment);
  if (!raw) return null;

  const dto = {
    id: idOf(raw),
    originalName: raw.originalName,
    mimeType: raw.mimeType,
    sizeBytes: raw.sizeBytes,
    uploadedBy: toActor(raw.uploadedById, { viewerRole }),
    createdAt: isoTimestamp(raw.createdAt),
  };

  if (COMMITTEE_ROLES.includes(viewerRole)) {
    dto.isInternal = Boolean(raw.isInternal);
  }

  return dto;
}

module.exports = {
  toAttachment,
  toMessage,
};
