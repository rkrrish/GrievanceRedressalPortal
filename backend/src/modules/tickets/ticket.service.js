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
const { AppError, ForbiddenError, ValidationError } = require('../../shared/AppError');
const { ROLES } = require('../../constants/roles');
const audit = require('../audit');
const catalog = require('../catalog');
const users = require('../users');
const {
  TICKET_STATUSES,
  TICKET_STATUS_VALUES,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_VALUES,
  TRANSITION_SOURCES,
} = require('../../constants/ticketStatus');
const { Counter } = require('./counter.model');
const { Ticket } = require('./ticket.model');
const { TicketAssignment } = require('./ticketAssignment.model');
const { TicketStatusHistory } = require('./ticketStatusHistory.model');
const autoClose = require('./ticket.autoClose');
const fsm = require('./ticket.fsm');
const policy = require('./ticket.policy');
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
  const ticket = await loadTicketForUser(user, ticketId);

  // BE-12: attachments belong to the conversations module; the detail DTO
  // embeds its visibility-filtered list (D-19/D-20). Lazy require keeps the
  // tickets <-> conversations load-time graph acyclic.
  const conversations = require('../conversations');
  const detail = ticket.toObject();
  detail.attachments = await conversations.listVisibleAttachments(user, ticket);
  return detail;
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

/**
 * Global ticket aggregates for the ADMIN stats endpoint (BE-13, D.1
 * `AdminStats`). Deliberately not caller-scoped: ADMIN never reads ticket
 * content, only counts (D-12). `byStatus`/`byPriority` are zero-filled so the
 * overview renders every bucket even when a status has no tickets.
 *
 * @returns {Promise<{total: number, byStatus: object, byPriority: object,
 *   byCommittee: Array<{committeeId: string, count: number}>}>}
 */
async function countsForStats() {
  const [total, statusRows, priorityRows, committeeRows] = await Promise.all([
    Ticket.countDocuments({}),
    Ticket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Ticket.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
    Ticket.aggregate([
      { $group: { _id: '$committeeId', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const byStatus = {};
  for (const status of TICKET_STATUS_VALUES) byStatus[status] = 0;
  for (const row of statusRows) {
    if (byStatus[row._id] !== undefined) byStatus[row._id] = row.count;
  }

  const byPriority = {};
  for (const priority of TICKET_PRIORITY_VALUES) byPriority[priority] = 0;
  for (const row of priorityRows) {
    if (byPriority[row._id] !== undefined) byPriority[row._id] = row.count;
  }

  return {
    total,
    byStatus,
    byPriority,
    byCommittee: committeeRows.map((row) => ({
      committeeId: String(row._id),
      count: row.count,
    })),
  };
}

/**
 * Transition a ticket through the FSM (BE-08).
 *
 * @param {object} user
 * @param {string} ticketId
 * @param {{toStatus: string, reason?: string, resolutionSummary?: string}} payload
 * @param {{requestId?: string, now?: Date}} [options]
 * @returns {Promise<object>} populated updated ticket
 */
async function transition(user, ticketId, payload = {}, options = {}) {
  return fsm.transition(user, ticketId, payload, options);
}

/**
 * Assign or reassign a ticket to an eligible committee member (BE-09).
 *
 * Only `COMMITTEE_FACULTY` of the ticket's committee may assign (AC-1). The
 * assignee must be active, a committee role, and belong to the ticket's
 * committee (AC-2). Status behaviour follows ADD D-14.1:
 * OPEN/UNDER_REVIEW/REOPENED => ASSIGNED (with a history row);
 * ASSIGNED/IN_PROGRESS/WAITING_FOR_INFORMATION => status unchanged;
 * RESOLVED/CLOSED => 409 TICKET_INVALID_TRANSITION.
 *
 * Write order follows ADD D-09: CAS ticket update, append history/assignment,
 * then audit. Failures after the CAS are logged with the requestId.
 *
 * @param {object} user fresh request user
 * @param {string} ticketId
 * @param {{assignedToId: string, note?: string}} payload
 * @param {{requestId?: string}} [options]
 * @returns {Promise<object>} populated updated ticket
 */
async function assign(user, ticketId, { assignedToId, note } = {}, { requestId } = {}) {
  const ticket = await loadTicketForUser(user, ticketId);

  if (user.role !== ROLES.COMMITTEE_FACULTY) {
    throw new ForbiddenError('RBAC_FORBIDDEN');
  }

  const fromStatus = ticket.status;
  const movesToAssigned = [
    TICKET_STATUSES.OPEN,
    TICKET_STATUSES.UNDER_REVIEW,
    TICKET_STATUSES.REOPENED,
  ].includes(fromStatus);
  const keepsStatus = [
    TICKET_STATUSES.ASSIGNED,
    TICKET_STATUSES.IN_PROGRESS,
    TICKET_STATUSES.WAITING_FOR_INFORMATION,
  ].includes(fromStatus);

  if (!movesToAssigned && !keepsStatus) {
    throw new AppError('TICKET_INVALID_TRANSITION');
  }

  const now = new Date();

  if (movesToAssigned) {
    // The FSM map owns the ASSIGNMENT edge (D-14.1).
    const decision = policy.evaluateTransition(user, ticket, TICKET_STATUSES.ASSIGNED, {
      now,
      source: TRANSITION_SOURCES.ASSIGNMENT,
    });
    if (!decision.ok) {
      throw new AppError(decision.code, undefined, decision.message, decision.details);
    }
  }

  const ticketCommitteeId = String(ticket.committeeId?._id ?? ticket.committeeId);
  const assignee = await users.findById(assignedToId);
  const assigneeRoleValid =
    assignee &&
    [ROLES.COMMITTEE_STUDENT, ROLES.COMMITTEE_FACULTY].includes(assignee.role);
  const assigneeInCommittee =
    assignee &&
    (assignee.committeeIds || []).some(
      (committeeId) => String(committeeId) === ticketCommitteeId
    );

  if (!assignee || !assignee.isActive || !assigneeRoleValid || !assigneeInCommittee) {
    throw new AppError('ASSIGNEE_INVALID');
  }

  const set = { currentAssigneeId: assignee._id, lastActivityAt: now };
  if (movesToAssigned) {
    set.status = TICKET_STATUSES.ASSIGNED;
  }

  // D-09 (1): compare-and-set on the expected status; null => concurrent change.
  const updated = await Ticket.findOneAndUpdate(
    { _id: ticket._id, status: fromStatus },
    { $set: set },
    { new: true }
  ).exec();

  if (!updated) {
    throw new AppError('TICKET_INVALID_TRANSITION');
  }

  // D-09 (2): append-only history rows (the ticket pointer above stays mutable).
  if (movesToAssigned) {
    try {
      await TicketStatusHistory.create({
        ticketId: updated._id,
        fromStatus,
        toStatus: TICKET_STATUSES.ASSIGNED,
        changedById: user._id,
        changedByRole: user.role,
        reason: null,
      });
    } catch (error) {
      logger.error('Ticket history write failed after assignment (no rollback in prototype).', {
        requestId: requestId || null,
        ticketId: String(updated._id),
        error,
      });
    }
  }

  try {
    await TicketAssignment.create({
      ticketId: updated._id,
      assignedToId: assignee._id,
      assignedById: user._id,
      note: note ? String(note).trim() : null,
    });
  } catch (error) {
    logger.error('Ticket assignment write failed after ticket update (no rollback in prototype).', {
      requestId: requestId || null,
      ticketId: String(updated._id),
      error,
    });
  }

  // D-09 (3): audit (failures propagate, D-18).
  const previousAssigneeId = ticket.currentAssigneeId?._id ?? ticket.currentAssigneeId ?? null;
  await audit.record({
    actor: user,
    actorRole: user.role,
    action: 'TICKET_ASSIGNED',
    targetType: 'TICKET',
    targetId: updated._id,
    before: { status: fromStatus, currentAssigneeId: previousAssigneeId },
    after: updated,
    metadata: {
      assignedToId: String(assignee._id),
      assignedById: String(user._id),
      previousAssigneeId: previousAssigneeId ? String(previousAssigneeId) : null,
      statusChanged: movesToAssigned,
    },
  });

  return loadTicketForUser(user, updated._id);
}

/**
 * Change a ticket's priority (BE-09).
 *
 * `COMMITTEE_FACULTY` of the ticket's committee only; CLOSED tickets are
 * `409 TICKET_CLOSED`. A no-op change returns the ticket without a new audit
 * row. The update is CAS on the expected status so a concurrent close wins.
 *
 * @param {object} user fresh request user
 * @param {string} ticketId
 * @param {{priority: string}} payload
 * @returns {Promise<object>} populated ticket
 */
async function setPriority(user, ticketId, { priority } = {}) {
  const ticket = await loadTicketForUser(user, ticketId);

  if (user.role !== ROLES.COMMITTEE_FACULTY) {
    throw new ForbiddenError('RBAC_FORBIDDEN');
  }

  if (ticket.status === TICKET_STATUSES.CLOSED) {
    throw new AppError('TICKET_CLOSED');
  }

  const fromPriority = ticket.priority;
  if (fromPriority === priority) {
    return ticket;
  }

  const updated = await Ticket.findOneAndUpdate(
    { _id: ticket._id, status: ticket.status },
    { $set: { priority, lastActivityAt: new Date() } },
    { new: true }
  ).exec();

  if (!updated) {
    const current = await Ticket.findById(ticket._id).lean();
    if (current && current.status === TICKET_STATUSES.CLOSED) {
      throw new AppError('TICKET_CLOSED');
    }
    throw new AppError('TICKET_INVALID_TRANSITION');
  }

  await audit.record({
    actor: user,
    actorRole: user.role,
    action: 'TICKET_PRIORITY_CHANGED',
    targetType: 'TICKET',
    targetId: updated._id,
    before: { priority: fromPriority },
    after: updated,
    metadata: { fromPriority, toPriority: priority },
  });

  return loadTicketForUser(user, updated._id);
}

/**
 * Submit post-resolution feedback (BE-10, ADD D-14.7, spec 03 §3.2.3).
 *
 * Only the complainant who owns a RESOLVED/CLOSED ticket may rate it, once.
 * The write is a compare-and-set on `feedback.submittedAt: null`, so two
 * concurrent submissions can never both succeed; the loser gets
 * `409 FEEDBACK_ALREADY_SUBMITTED`. Feedback survives later reopen/re-resolve.
 *
 * @param {object} user fresh request user
 * @param {string} ticketId
 * @param {{rating: number, comment?: string}} payload validated body
 * @returns {Promise<object>} populated ticket detail
 */
async function submitFeedback(user, ticketId, { rating, comment } = {}) {
  const ticket = await loadTicketForUser(user, ticketId);

  // Committee members pass the read gate; feedback is owner-only (ADMIN is
  // already rejected inside loadTicketForUser, D-12).
  if (!policy.isTicketOwner(user, ticket)) {
    throw new ForbiddenError('RBAC_FORBIDDEN');
  }

  if (!RESOLVED_STATUSES.includes(ticket.status)) {
    throw new ValidationError('Feedback allowed only on resolved or closed grievances.');
  }

  const now = new Date();
  const normalizedComment =
    typeof comment === 'string' && comment.trim().length > 0 ? comment.trim() : null;

  // D-09 (1): CAS on the ticket row. `feedback.submittedAt: null` makes the
  // "once per ticket" rule atomic under concurrent submissions.
  const updated = await Ticket.findOneAndUpdate(
    {
      _id: ticket._id,
      requesterId: user._id,
      status: { $in: RESOLVED_STATUSES },
      'feedback.submittedAt': null,
    },
    {
      $set: {
        'feedback.rating': rating,
        'feedback.comment': normalizedComment,
        'feedback.submittedAt': now,
        lastActivityAt: now,
      },
    },
    { new: true }
  ).exec();

  if (!updated) {
    // Explain the lost CAS: an existing submission wins over a status change.
    const current = await Ticket.findById(ticket._id).lean();
    if (current && current.feedback && current.feedback.submittedAt) {
      throw new AppError('FEEDBACK_ALREADY_SUBMITTED');
    }
    throw new ValidationError('Feedback allowed only on resolved or closed grievances.');
  }

  // D-09 (3): audit. D-18 metadata carries the rating only, never the comment.
  await audit.record({
    actor: user,
    actorRole: user.role,
    action: 'TICKET_FEEDBACK_SUBMITTED',
    targetType: 'TICKET',
    targetId: updated._id,
    before: { status: ticket.status },
    after: updated,
    metadata: { rating },
  });

  return loadTicketForUser(user, updated._id);
}

/**
 * Chronological ticket timeline (BE-08/BE-09): STATUS_CHANGE and ASSIGNMENT
 * entries interleaved ascending by `at`, paginated across both collections.
 *
 * Each collection is read up to `skip + limit` rows (any final-page entry must
 * be within that window of its own collection), merged, sorted and sliced.
 * ADMIN is rejected by the access gate (D-12).
 *
 * @param {object} user
 * @param {string} ticketId
 * @param {{skip?: number, limit?: number}} pagination
 * @returns {Promise<{items: object[], total: number, viewerRole: string}>}
 */
async function getHistory(user, ticketId, { skip = 0, limit = 20 } = {}) {
  // Access gate (also rejects ADMIN).
  const ticket = await loadTicketForUser(user, ticketId);

  const filter = { ticketId: ticket._id };
  const window = skip + limit;

  const [statusRows, assignmentRows, statusTotal, assignmentTotal] = await Promise.all([
    TicketStatusHistory.find(filter)
      .populate({ path: 'changedById', select: 'name designation role' })
      .sort({ createdAt: 1, _id: 1 })
      .limit(window)
      .lean(),
    TicketAssignment.find(filter)
      .populate([
        { path: 'assignedToId', select: 'name designation role' },
        { path: 'assignedById', select: 'name designation role' },
      ])
      .sort({ createdAt: 1, _id: 1 })
      .limit(window)
      .lean(),
    TicketStatusHistory.countDocuments(filter),
    TicketAssignment.countDocuments(filter),
  ]);

  // Stable total order: timestamp, then write order (status row first), then id.
  const typeOrder = { STATUS_CHANGE: 0, ASSIGNMENT: 1 };
  const merged = [
    ...statusRows.map((row) => ({ ...row, type: 'STATUS_CHANGE' })),
    ...assignmentRows.map((row) => ({ ...row, type: 'ASSIGNMENT' })),
  ].sort((a, b) => {
    const delta = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    if (delta !== 0) return delta;
    const typeDelta = typeOrder[a.type] - typeOrder[b.type];
    if (typeDelta !== 0) return typeDelta;
    return String(a._id).localeCompare(String(b._id));
  });

  return {
    items: merged.slice(skip, skip + limit),
    total: statusTotal + assignmentTotal,
    viewerRole: user.role,
  };
}

function getPolicy() {
  return policy.getPolicy();
}

module.exports = {
  ACTIVE_STATUSES,
  assign,
  buildListFilter,
  countsForStats,
  create,
  getById,
  list,
  nextTicketNumber,
  resolvePriority,
  setPriority,
  submitFeedback,
  summary,
  transition,
  getHistory,
  getPolicy,
};
