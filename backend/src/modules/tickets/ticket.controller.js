/**
 * Tickets HTTP controller (BE-06). Thin: parse → service → response envelope.
 *
 * No controller writes an error response; AppError instances are serialized by
 * the central error middleware.
 */
const { parsePagination } = require('../../shared/pagination');
const { ok, paginated } = require('../../shared/response');
const tickets = require('./ticket.service');
const { toTicketDetail, toTicketListItem } = require('./ticket.dto');

async function create(req, res) {
  const ticket = await tickets.create({
    user: req.user,
    subject: req.body.subject,
    description: req.body.description,
    categoryId: req.body.categoryId,
    priority: req.body.priority,
    requestId: req.id,
  });

  return ok(res, toTicketDetail(ticket), undefined, 201);
}

async function list(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await tickets.list(req.user, req.query, { skip, limit });

  return paginated(res, items.map((ticket) => toTicketListItem(ticket)), { page, limit, total });
}

async function getById(req, res) {
  const ticket = await tickets.getById(req.user, req.params.ticketId);

  return ok(res, toTicketDetail(ticket));
}

async function summary(req, res) {
  const data = await tickets.summary(req.user, {
    committeeId: req.query.committeeId,
  });

  return ok(res, data);
}

module.exports = {
  create,
  list,
  getById,
  summary,
};
