/**
 * Tickets service (BE-06).
 *
 * Owns grievance creation, complainant-scoped listing/detail and dashboard
 * summary counts. Services never touch req/res; callers pass plain data and a
 * `requestId` for post-write failure logging (ADD D-09).
 *
 * Other modules are imported only through their index.js (D-10).
 */
const mongoose = require('mongoose');

const logger = require('../../shared/logger');
const { ForbiddenError } = require('../../shared/AppError');
const { ROLES } = require('../../constants/roles');
const audit = require('../audit');
const catalog = require('../catalog');
const users = require('../users');
const {
  TICKET_STATUSES,
  TICKET_STATUS_VALUES,
  TICKET_PRIORITIES,
} = require('../../constants/ticketStatus');
const { Counter } = require('./counter.model');
const { Ticket } = require('./ticket.model');
const { TicketStatusHistory } = require('./ticketStatusHistory.model');
const autoClose = require('./ticket.autoClose');
const {
  buildScopeFilter,
  committeeIdStrings,
  isCommitteeMember,
  loadTicketForUser,
} = require('./ticket.access');

const PRIORITY_RANK = Object.freeze({
  [TICKET_PRIORITIES.LOW]: 0,
  [TICKET_PRIORITIES.MEDIUM]: 1,
  [TICKET_PRIORITIES.HIGH]: 2,
  [TICKET_PRIORITIES.URGENT]: 3,
});

const ACTIVE_STATUSES = Object.freeze([
  TICKET_STATUSES.OPEN,
  TICKET_STATUSES.UNDER_REVIEW,
  TICKET_STATUSES.ASSIGNED,
  TICKET_STATUSES.IN_PROGRESS,
  TICKET_STATUSES.WAITING_FOR_INFORMATION,
  TICKET_STATUSES.REOPENED,
]);

const RESOLVED_STATUSES = Object.freeze([TICKET_STATUSES.RESOLVED, TICKET_STATUSES.CLOSED]);

const UNASSIGNED_STATUSES = Object.freeze([
  TICKET_STATUSES.OPEN,
  TICKET_STATUSES.UNDER_REVIEW,
  TICKET_STATUSES.REOPENED,
]);

const LIST_POPULATE = Object.freeze([
  { path: 'categoryId', select: 'name' },
  { path: 'committeeId', select: 'code name' },
  { path: 'currentAssigneeId', select: 'name designation role' },
]);

// ADD D-22: `GRV-<UTC year>-<seq padded to 5>`; beyond 99999 the number grows.
async function nextTicketNumber(now = new Date()) {
  const year = now.getUTCFullYear();
  const key = `ticket_${year}`;

  for (let attempt = 0; ; attempt += 1) {
    try {
      const counter = await Counter.findByIdAndUpdate(
        key,
        { $inc: { seq: 1 } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      ).exec();

      return `GRV-${year}-${String(counter.seq).padStart(5, '0')}`;
    } catch (error) {
      // Two concurrent first-ever upserts can race on the counter `_id`;
      // retrying finds the now-existing document and increments atomically.
      const duplicateKey = error && error.code === 11000;
      if (duplicateKey && attempt < 5) continue;
      throw error;
    }
  }
}

/**
 * Resolve the create priority (ADD D-15): omit ⇒ category default; a lower
 * rank than the category default is silently raised to that default.
 *
 * @param {string|undefined} requested
 * @param {string} categoryDefault
 * @returns {string}
 */
function resolvePriority(requested, categoryDefault) {
  const fallback = Object.values(TICKET_PRIORITIES).includes(categoryDefault)
    ? categoryDefault
    : TICKET_PRIORITIES.MEDIUM;

  if (!requested) return fallback;

  return PRIORITY_RANK[requested] >= PRIORITY_RANK[fallback] ? requested : fallback;
}

/**
 * Create a grievance for a complainant.
 *
 * Write order follows ADD D-09: ticket row → initial history row → audit row.
 * A history write failure is logged and does not roll the ticket back; audit
 * failures propagate (D-18 fail-closed).
 *
 * @param {object} input
 * @param {object} input.user fresh request user (complainant)
 * @param {string} input.subject
 * @param {string} input.description
 * @param {string} input.categoryId
 * @param {string} [input.priority]
 * @param {string} [input.requestId] for post-write failure logging only
 * @returns {Promise<object>} populated ticket document
 */
async function create({ user, subject, description, categoryId, priority, requestId } = {}) {
  // Category lookup also enforces `CATEGORY_INACTIVE` / `RESOURCE_NOT_FOUND`.
  const { category, committee } = await catalog.resolveCategoryForTicket(categoryId);

  const now = new Date();
  const ticket = await Ticket.create({
    ticketNumber: await nextTicketNumber(now),
    subject,
    description,
    categoryId: category._id,
    committeeId: committee._id,
    requesterId: user._id,
    status: TICKET_STATUSES.OPEN,
    priority: resolvePriority(priority, category.defaultPriority),
    lastActivityAt: now,
  });

  try {
    await TicketStatusHistory.create({
      ticketId: ticket._id,
      fromStatus: null,
      toStatus: TICKET_STATUSES.OPEN,
      changedById: user._id,
      changedByRole: user.role,
      reason: null,
    });
  } catch (error) {
    logger.error('Ticket history write failed after create (no rollback in prototype).', {
      requestId: requestId || null,
      ticketId: String(ticket._id),
      error,
    });
  }

  await audit.record({
    actor: user,
    actorRole: user.role,
    action: 'TICKET_CREATED',
    targetType: 'TICKET',
    targetId: ticket._id,
    after: ticket,
    metadata: { categoryId: String(category._id), committeeId: String(committee._id) },
  });

  return loadTicketForUser(user, ticket._id);
}

/**
 * Build the list filter from the caller scope plus D.2 query filters.
 *
 * Committee callers may only narrow to a committee they belong to; a
 * `committeeId` outside that scope is `403 RBAC_FORBIDDEN` (BE-07 AC-3).
 * `assignedToMe` applies to committee callers only (D.2).
 *
 * `scope=active|resolved` is intersected with an explicit `status` CSV so the
 * two can never contradict each other silently.
 *
 * @param {object} user
 * @param {object} filters parsed query
 * @returns {object} Mongo filter
 */
function buildListFilter(user, filters = {}) {
  const filter = buildScopeFilter(user);

  if (isCommitteeMember(user)) {
    if (filters.committeeId && !committeeIdStrings(user).includes(String(filters.committeeId))) {
      throw new ForbiddenError('RBAC_FORBIDDEN');
    }
    if (filters.assignedToMe === true || filters.assignedToMe === 'true') {
      filter.currentAssigneeId = user._id;
    }
  }

  let statuses = filters.status ? [...filters.status] : [...TICKET_STATUS_VALUES];

  if (filters.scope === 'active') {
    statuses = statuses.filter((status) => ACTIVE_STATUSES.includes(status));
  } else if (filters.scope === 'resolved') {
    statuses = statuses.filter((status) => RESOLVED_STATUSES.includes(status));
  }

  if (statuses.length !== TICKET_STATUS_VALUES.length) {
    filter.status = { $in: statuses };
  }

  if (filters.priority) {
    filter.priority = { $in: [...filters.priority] };
  }

  if (filters.categoryId) filter.categoryId = filters.categoryId;
  if (filters.committeeId) filter.committeeId = filters.committeeId;

  return filter;
}

/**
 * Paginated ticket list, newest activity first (D-25/D-27).
 *
 * Committee callers get each item's complainant attached as
 * `requesterProfile` from one batched users lookup (D-19 masking happens in
 * the DTO); complainants and ADMIN never load it.
 *
 * @param {object} user
 * @param {object} filters parsed query
 * @param {{skip?: number, limit?: number}} pagination
 * @returns {Promise<{items: object[], total: number}>}
 */
async function list(user, filters = {}, { skip = 0, limit = 20 } = {}) {
  const filter = buildListFilter(user, filters);

  // D-14.4: lazy auto-close hook; a no-op until BE-08.
  await autoClose.autoCloseExpired(filter);

  const [items, total] = await Promise.all([
    Ticket.find(filter)
      .populate(LIST_POPULATE)
      .sort({ lastActivityAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Ticket.countDocuments(filter),
  ]);

  if (isCommitteeMember(user) && items.length > 0) {
    const profiles = await users.findPublicProfiles(items.map((item) => item.requesterId));
    for (const item of items) {
      item.requesterProfile = profiles.get(String(item.requesterId)) || null;
    }
  }

  return { items, total };
}

/**
 * Fetch one ticket through the access gate.
 *
 * @param {object} user
 * @param {string} ticketId
 * @returns {Promise<object>} populated ticket document
 */
async function getById(user, ticketId) {
  // D-14.4: lazy auto-close hook; a no-op until BE-08.
  await autoClose.autoCloseExpired({ _id: ticketId });
  return loadTicketForUser(user, ticketId);
}

/**
 * Caller-scoped dashboard counts (ADD D.1 `Summary`).
 *
 * ADMIN is blocked (D-12); committee callers are scoped to their committees
 * and may narrow with `committeeId` only inside that scope. `unassigned` =
 * OPEN/UNDER_REVIEW/REOPENED with no assignee.
 *
 * @param {object} user
 * @param {{committeeId?: string}} [filters]
 * @returns {Promise<{total: number, byStatus: object, unassigned: number}>}
 */
async function summary(user, { committeeId } = {}) {
  if (user.role === ROLES.ADMIN) {
    throw new ForbiddenError('RBAC_FORBIDDEN');
  }

  const scope = buildScopeFilter(user);
  if (committeeId) {
    if (isCommitteeMember(user) && !committeeIdStrings(user).includes(String(committeeId))) {
      throw new ForbiddenError('RBAC_FORBIDDEN');
    }
    scope.committeeId = new mongoose.Types.ObjectId(String(committeeId));
  }

  // D-14.4: lazy auto-close hook; a no-op until BE-08.
  await autoClose.autoCloseExpired(scope);

  const [rows, unassigned] = await Promise.all([
    Ticket.aggregate([{ $match: scope }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Ticket.countDocuments({
      ...scope,
      currentAssigneeId: null,
      status: { $in: UNASSIGNED_STATUSES },
    }),
  ]);

  const byStatus = {};
  for (const status of TICKET_STATUS_VALUES) {
    byStatus[status] = 0;
  }

  let total = 0;
  for (const row of rows) {
    if (byStatus[row._id] !== undefined) {
      byStatus[row._id] = row.count;
    }
    total += row.count;
  }

  return { total, byStatus, unassigned };
}

module.exports = {
  ACTIVE_STATUSES,
  buildListFilter,
  create,
  getById,
  list,
  nextTicketNumber,
  resolvePriority,
  summary,
};
