/**
 * Ticket access rules (ADD D-12/D-19, BE-06 complainant scope).
 *
 * `loadTicketForUser(user, ticketId)` is the single read gate the rest of the
 * module uses. BE-06 implements the complainant scope only; BE-07 extends this
 * file with committee scopes and ADMIN metadata-only views. Until then any
 * non-complainant caller is rejected with `403 RBAC_FORBIDDEN` — never a leak.
 */
const { ForbiddenError, NotFoundError } = require('../../shared/AppError');
const { COMPLAINANT_ROLES } = require('../../constants/roles');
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

/**
 * Mongo filter that restricts reads to the caller's scope.
 *
 * @param {object} user fresh request user
 * @returns {{requesterId: *}}
 * @throws {ForbiddenError} RBAC_FORBIDDEN for non-complainant roles (BE-06)
 */
function buildScopeFilter(user) {
  if (isComplainant(user)) {
    return { requesterId: user._id };
  }

  // BE-07 adds committee scopes and the ADMIN metadata-only list (D-12).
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
 * Load a ticket the caller is allowed to read, applying complainant ownership.
 *
 * Non-existent ⇒ `404 RESOURCE_NOT_FOUND`; exists but out of scope ⇒
 * `403 RBAC_FORBIDDEN` (D-12).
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

  throw new ForbiddenError('RBAC_FORBIDDEN');
}

module.exports = {
  DETAIL_POPULATE,
  buildScopeFilter,
  findTicketDetail,
  loadTicketForUser,
};
