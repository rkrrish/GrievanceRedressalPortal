/**
 * Ticket response DTO builders (ADD D.1, BE-06 own view + BE-07 role variants).
 *
 * `viewerRole` drives both complainant visibility and actor masking:
 * - complainants (STUDENT/FACULTY_STAFF): `complainant` omitted (own view);
 * - COMMITTEE_STUDENT: `complainant { name, designation }`, actors masked (D-19);
 * - COMMITTEE_FACULTY: full complainant profile, actors with ids;
 * - ADMIN: metadata-only list items built by `toAdminTicketListItem` (D-12).
 *
 * `attachments` stays `[]` until BE-12 and `actions` arrives with BE-08.
 */

const { ROLES } = require('../../constants/roles');
const { asId, toPlain, toActor } = require('./actor.dto');

function isoTimestamp(value) {
  if (!value) return null;
  return new Date(value).toISOString();
}

/**
 * Map a requester document to the `complainant` block.
 *
 * @param {object|null} user populated requester (or a public profile object)
 * @param {{includeProfile?: boolean}} [options] full D.1 profile for COMMITTEE_FACULTY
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

/**
 * Role-driven complainant block (D-19): masked for COMMITTEE_STUDENT, full
 * profile for COMMITTEE_FACULTY, omitted for complainants and ADMIN.
 *
 * @param {object|null} user populated requester or public profile
 * @param {string} [viewerRole]
 * @returns {object|undefined}
 */
function toComplainantForViewer(user, viewerRole) {
  if (viewerRole === ROLES.COMMITTEE_STUDENT) {
    return toComplainant(user);
  }
  if (viewerRole === ROLES.COMMITTEE_FACULTY) {
    return toComplainant(user, { includeProfile: true });
  }
  return undefined;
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
 * @param {{viewerRole?: string}} [options]
 * @returns {object|null}
 */
function toTicketListItem(ticket, { viewerRole } = {}) {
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
    assignee: toActor(raw.currentAssigneeId, { viewerRole }),
    createdAt: isoTimestamp(raw.createdAt),
    updatedAt: isoTimestamp(raw.updatedAt),
    lastActivityAt: isoTimestamp(raw.lastActivityAt),
  };

  // Detail populates `requesterId`; lists batch-load `requesterProfile`
  // (users.findPublicProfiles) to avoid one user join per ticket.
  const complainant = toComplainantForViewer(
    raw.requesterProfile ?? raw.requesterId,
    viewerRole
  );
  if (complainant) {
    item.complainant = complainant;
  }

  return item;
}

/**
 * ADD D.1 ADMIN list item (metadata only, D-12): no subject, description,
 * complainant or assignee.
 *
 * @param {object} ticket populated ticket document or plain object
 * @returns {object|null}
 */
function toAdminTicketListItem(ticket) {
  const raw = toPlain(ticket);
  if (!raw) return null;

  return {
    id: asId(raw),
    ticketNumber: raw.ticketNumber,
    category: toCategoryRef(raw.categoryId),
    committee: toCommitteeRef(raw.committeeId),
    status: raw.status,
    priority: raw.priority,
    createdAt: isoTimestamp(raw.createdAt),
    updatedAt: isoTimestamp(raw.updatedAt),
  };
}

function toResolution(ticket, { viewerRole } = {}) {
  if (!ticket.resolvedAt) return null;

  return {
    summary: ticket.resolutionSummary ?? null,
    resolvedBy: toActor(ticket.resolvedById, { viewerRole }),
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
 * @param {object} ticket populated ticket document or plain object
 * @param {{viewerRole?: string}} [options]
 * @returns {object|null}
 */
function toTicketDetail(ticket, options = {}) {
  const raw = toPlain(ticket);
  if (!raw) return null;

  return {
    ...toTicketListItem(ticket, options),
    description: raw.description,
    resolution: toResolution(raw, options),
    closedAt: isoTimestamp(raw.closedAt),
    reopenCount: raw.reopenCount ?? 0,
    feedback: toFeedback(raw.feedback),
    attachments: [],
  };
}

module.exports = {
  toAdminTicketListItem,
  toComplainant,
  toTicketListItem,
  toTicketDetail,
};
