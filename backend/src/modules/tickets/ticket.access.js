/**
 * Ticket access rules (ADD D-12/D-13/D-19).
 *
 * Caller scopes enforced here:
 * - complainants (`STUDENT`, `FACULTY_STAFF`): own tickets only;
 * - committee members (`COMMITTEE_STUDENT`, `COMMITTEE_FACULTY`): every ticket
 *   whose `committeeId` is in the caller's `committeeIds`;
 * - `ADMIN`: metadata-only list, never ticket content (`GET /tickets/:id` 403).
 *
 * Non-existent ids are `404 RESOURCE_NOT_FOUND`; existing ids outside the
 * caller scope are `403 RBAC_FORBIDDEN` (D-12).
 */

const { ForbiddenError, NotFoundError } = require('../../shared/AppError');
const {
  ROLES,
  COMPLAINANT_ROLES,
  COMMITTEE_ROLES,
} = require('../../constants/roles');
const { Ticket } = require('./ticket.model');

const DETAIL_POPULATE = Object.freeze([
  { path: 'categoryId', select: 'name' },
  { path: 'committeeId', select: 'code name' },
  { path: 'currentAssigneeId', select: 'name designation role' },
  { path: 'requesterId', select: 'name designation email phone department institutionalId' },
  { path: 'resolvedById', select: 'name designation role' },
]);

function isComplainant(user) {
  return Boolean(user) && COMPLAINANT_ROLES.includes(user.role);
}

function isCommitteeMember(user) {
  return Boolean(user) && COMMITTEE_ROLES.includes(user.role);
}

/**
 * String ids of the committees a committee member belongs to.
 *
 * @param {object} user fresh request user
 * @returns {string[]}
 */
function committeeIdStrings(user) {
  return (user?.committeeIds || []).map((committeeId) => String(committeeId));
}

/**
 * Mongo filter that restricts reads to the caller's scope.
 *
 * The ADMIN filter is intentionally the empty filter: it is only ever used by
 * the metadata-only list. Content reads go through `loadTicketForUser`, which
 * always rejects ADMIN (D-12).
 *
 * @param {object} user fresh request user
 * @returns {object} Mongo filter
 * @throws {ForbiddenError} RBAC_FORBIDDEN for unknown roles
 */
function buildScopeFilter(user) {
  if (isComplainant(user)) {
    return { requesterId: user._id };
  }

  if (isCommitteeMember(user)) {
    return { committeeId: { $in: user.committeeIds } };
  }

  if (user && user.role === ROLES.ADMIN) {
    return {};
  }

  throw new ForbiddenError('RBAC_FORBIDDEN');
}

/**
 * Load one ticket for a population-aware detail response.
 *
 * @param {string} ticketId validated 24-char id
 * @returns {Promise<object|null>}
 */
function findTicketDetail(ticketId) {
  return Ticket.findById(ticketId).populate(DETAIL_POPULATE).exec();
}

/**
 * Load a ticket the caller is allowed to read.
 *
 * @param {object} user fresh request user
 * @param {string} ticketId validated 24-char id
 * @returns {Promise<object>} populated ticket document
 */
async function loadTicketForUser(user, ticketId) {
  const ticket = await findTicketDetail(ticketId);

  if (!ticket) {
    throw new NotFoundError('Ticket not found.');
  }

  if (isComplainant(user)) {
    const requesterId = ticket.requesterId?._id ?? ticket.requesterId;
    if (String(requesterId) !== String(user._id)) {
      throw new ForbiddenError('RBAC_FORBIDDEN');
    }
    return ticket;
  }

  if (isCommitteeMember(user)) {
    const committeeId = ticket.committeeId?._id ?? ticket.committeeId;
    if (!committeeIdStrings(user).includes(String(committeeId))) {
      throw new ForbiddenError('RBAC_FORBIDDEN');
    }
    return ticket;
  }

  // ADMIN never reads ticket content (D-12), and no other role reaches here.
  throw new ForbiddenError('RBAC_FORBIDDEN');
}

module.exports = {
  DETAIL_POPULATE,
  buildScopeFilter,
  committeeIdStrings,
  findTicketDetail,
  isCommitteeMember,
  isComplainant,
  loadTicketForUser,
};
