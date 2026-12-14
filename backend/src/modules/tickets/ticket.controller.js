/**
 * Tickets HTTP controller (BE-06/BE-07). Thin: parse → service → envelope.
 *
 * Role variants are selected here: ADMIN list items are metadata-only (D-12),
 * every other list/detail response goes through the viewer-aware DTO builders
 * so COMMITTEE_STUDENT masking (D-19) is applied at the boundary.
 *
 * No controller writes an error response; AppError instances are serialized by
 * the central error middleware.
 */
const { parsePagination } = require('../../shared/pagination');
const { ok, paginated } = require('../../shared/response');
const { ROLES } = require('../../constants/roles');
const tickets = require('./ticket.service');
const {
  toAdminTicketListItem,
  toHistoryEntry,
  toTicketDetail,
  toTicketListItem,
} = require('./ticket.dto');

async function create(req, res) {
  const ticket = await tickets.create({
    user: req.user,
    subject: req.body.subject,
    description: req.body.description,
    categoryId: req.body.categoryId,
    priority: req.body.priority,
    requestId: req.id,
  });

  return ok(res, toTicketDetail(ticket, { viewer: req.user, viewerRole: req.user.role }), undefined, 201);
}

async function list(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await tickets.list(req.user, req.query, { skip, limit });

  const data =
    req.user.role === ROLES.ADMIN
      ? items.map(toAdminTicketListItem)
      : items.map((ticket) => toTicketListItem(ticket, { viewerRole: req.user.role }));

  return paginated(res, data, { page, limit, total });
}

async function getById(req, res) {
  const ticket = await tickets.getById(req.user, req.params.ticketId);

  return ok(res, toTicketDetail(ticket, { viewer: req.user, viewerRole: req.user.role }));
}

async function summary(req, res) {
  const data = await tickets.summary(req.user, {
    committeeId: req.query.committeeId,
  });

  return ok(res, data);
}

async function transition(req, res) {
  const ticket = await tickets.transition(
    req.user,
    req.params.ticketId,
    req.body,
    { requestId: req.id }
  );

  return ok(res, toTicketDetail(ticket, { viewer: req.user, viewerRole: req.user.role }));
}

async function assign(req, res) {
  const ticket = await tickets.assign(
    req.user,
    req.params.ticketId,
    { assignedToId: req.body.assignedToId, note: req.body.note },
    { requestId: req.id }
  );

  return ok(res, toTicketDetail(ticket, { viewer: req.user, viewerRole: req.user.role }));
}

async function setPriority(req, res) {
  const ticket = await tickets.setPriority(req.user, req.params.ticketId, {
    priority: req.body.priority,
  });

  return ok(res, toTicketDetail(ticket, { viewer: req.user, viewerRole: req.user.role }));
}

async function getHistory(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total, viewerRole } = await tickets.getHistory(req.user, req.params.ticketId, {
    skip,
    limit,
  });

  return paginated(
    res,
    items.map((entry) => toHistoryEntry(entry, { viewerRole })),
    { page, limit, total }
  );
}

module.exports = {
  assign,
  create,
  list,
  getById,
  summary,
  transition,
  getHistory,
  setPriority,
};
