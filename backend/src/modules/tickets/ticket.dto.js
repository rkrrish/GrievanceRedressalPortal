/**
 * Ticket response DTO builders (ADD D.1, BE-06 own-view subset).
 *
 * Only complainant/own views are built by this ticket: the `complainant` block
 * is omitted for the requester, `attachments` is always `[]` until BE-12 and
 * the `actions` block arrives with BE-08. D-19 masking (committee callers) is
 * BE-07's job; the optional flags below keep the builders ready for it.
 */

function toPlain(value) {
  if (value && typeof value.toObject === 'function') {
    return value.toObject();
  }
  return value || null;
}

function asId(value) {
  if (value == null) return null;
  if (typeof value === 'object') return String(value._id ?? value.id);
  return String(value);
}

function isoTimestamp(value) {
  if (!value) return null;
  return new Date(value).toISOString();
}

/**
 * Map a user document to the ADD D.1 `Actor` DTO.
 *
 * Returns null for a missing actor or an unpopulated ObjectId (the callers
 * always populate actors, so a bare id means "no actor to render").
 *
 * @param {object|null} user
 * @returns {{id: string, name: string, designation: string, role: string}|null}
 */
function toActor(user) {
  const raw = toPlain(user);
  if (!raw || typeof raw !== 'object' || !raw.name) return null;

  return {
    id: asId(raw),
    name: raw.name,
    designation: raw.designation,
    role: raw.role,
  };
}

/**
 * Map a requester document to the `complainant` block.
 *
 * Own views omit it entirely; `includeProfile` produces the D.1
 * COMMITTEE_FACULTY shape and stays unused until BE-07.
 *
 * @param {object|null} user populated requester
 * @param {{includeProfile?: boolean}} [options]
 * @returns {object|null}
 */
function toComplainant(user, { includeProfile = false } = {}) {
  const raw = toPlain(user);
  if (!raw || typeof raw !== 'object' || !raw.name) return null;

  const dto = { name: raw.name, designation: raw.designation };

  if (includeProfile) {
    dto.id = asId(raw);
    dto.email = raw.email ?? null;
    dto.phone = raw.phone ?? null;
    dto.department = raw.department ?? null;
    dto.institutionalId = raw.institutionalId ?? null;
  }

  return dto;
}

function toCategoryRef(category) {
  const raw = toPlain(category);
  if (!raw) return null;

  if (typeof raw !== 'object') {
    return { id: String(raw) };
  }

  return {
    id: asId(raw),
    name: raw.name,
  };
}

function toCommitteeRef(committee) {
  const raw = toPlain(committee);
  if (!raw) return null;

  if (typeof raw !== 'object') {
    return { id: String(raw) };
  }

  return {
    id: asId(raw),
    code: raw.code,
    name: raw.name,
  };
}

/**
 * Map a populated ticket document to the ADD D.1 `TicketListItem` DTO.
 *
 * @param {object} ticket populated ticket document or plain object
 * @param {{includeComplainant?: boolean, complainantProfile?: boolean}} [options]
 * @returns {object|null}
 */
function toTicketListItem(ticket, { includeComplainant = false, complainantProfile = false } = {}) {
  const raw = toPlain(ticket);
  if (!raw) return null;

  const item = {
    id: asId(raw),
    ticketNumber: raw.ticketNumber,
    subject: raw.subject,
    category: toCategoryRef(raw.categoryId),
    committee: toCommitteeRef(raw.committeeId),
    status: raw.status,
    priority: raw.priority,
    assignee: toActor(raw.currentAssigneeId),
    createdAt: isoTimestamp(raw.createdAt),
    updatedAt: isoTimestamp(raw.updatedAt),
    lastActivityAt: isoTimestamp(raw.lastActivityAt),
  };

  if (includeComplainant) {
    item.complainant = toComplainant(raw.requesterId, { includeProfile: complainantProfile });
  }

  return item;
}

function toResolution(ticket) {
  if (!ticket.resolvedAt) return null;

  return {
    summary: ticket.resolutionSummary ?? null,
    resolvedBy: toActor(ticket.resolvedById),
    resolvedAt: isoTimestamp(ticket.resolvedAt),
  };
}

function toFeedback(feedback) {
  const raw = toPlain(feedback);
  if (!raw || !raw.submittedAt) return null;

  return {
    rating: raw.rating,
    comment: raw.comment ?? null,
    submittedAt: isoTimestamp(raw.submittedAt),
  };
}

/**
 * Map a populated ticket document to the ADD D.1 `TicketDetail` DTO.
 *
 * `attachments` is empty and `actions` is absent in BE-06; BE-12 and BE-08 add
 * them without changing the existing keys.
 *
 * @param {object} ticket populated ticket document or plain object
 * @param {{includeComplainant?: boolean, complainantProfile?: boolean}} [options]
 * @returns {object|null}
 */
function toTicketDetail(ticket, options = {}) {
  const raw = toPlain(ticket);
  if (!raw) return null;

  return {
    ...toTicketListItem(ticket, options),
    description: raw.description,
    resolution: toResolution(raw),
    closedAt: isoTimestamp(raw.closedAt),
    reopenCount: raw.reopenCount ?? 0,
    feedback: toFeedback(raw.feedback),
    attachments: [],
  };
}

module.exports = {
  toActor,
  toComplainant,
  toTicketListItem,
  toTicketDetail,
};
