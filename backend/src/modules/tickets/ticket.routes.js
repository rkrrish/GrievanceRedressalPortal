/**
 * Ticket routes (BE-06, spec 03 §3.2.3 + ADD D.2).
 *
 * Mounted at the API v1 root because the public paths are `/tickets…`.
 * `/tickets/summary` is declared before `/tickets/:ticketId` so the literal
 * path can never be captured as an id.
 */
const express = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const { ok } = require('../../shared/response');
const validate = require('../../middlewares/validate');
const { authenticate } = require('../../middlewares/auth');
const requireRole = require('../../middlewares/rbac');
const { ROLES } = require('../../constants/roles');
const { paginationSchema } = require('../../shared/pagination');
const {
  assignmentBodySchema,
  createTicketSchema,
  feedbackBodySchema,
  priorityBodySchema,
  ticketIdParamsSchema,
  ticketListQuerySchema,
  ticketSummaryQuerySchema,
  transitionBodySchema,
} = require('./ticket.schemas');
const controller = require('./ticket.controller');
const tickets = require('./ticket.service');
const { toTicketDetail } = require('./ticket.dto');

const router = express.Router();

/**
 * Thin handler for BE-10. BE-10's file scope lists the routes file but not the
 * controller, so the parse → service → envelope step lives here; it still never
 * builds an error response (AppError is serialized by the error middleware).
 */
async function submitFeedback(req, res) {
  const ticket = await tickets.submitFeedback(req.user, req.params.ticketId, req.body);
  return ok(
    res,
    toTicketDetail(ticket, { viewer: req.user, viewerRole: req.user.role }),
    undefined,
    201
  );
}

router.get(
  '/tickets/summary',
  authenticate,
  validate({ query: ticketSummaryQuerySchema }),
  asyncHandler(controller.summary)
);

router.get(
  '/tickets',
  authenticate,
  validate({ query: ticketListQuerySchema }),
  asyncHandler(controller.list)
);

router.post(
  '/tickets',
  authenticate,
  requireRole(ROLES.STUDENT, ROLES.FACULTY_STAFF),
  validate({ body: createTicketSchema }),
  asyncHandler(controller.create)
);

router.get(
  '/tickets/:ticketId/history',
  authenticate,
  validate({ params: ticketIdParamsSchema, query: paginationSchema }),
  asyncHandler(controller.getHistory)
);

router.post(
  '/tickets/:ticketId/assignments',
  authenticate,
  validate({ params: ticketIdParamsSchema, body: assignmentBodySchema }),
  asyncHandler(controller.assign)
);

router.patch(
  '/tickets/:ticketId/priority',
  authenticate,
  validate({ params: ticketIdParamsSchema, body: priorityBodySchema }),
  asyncHandler(controller.setPriority)
);

router.post(
  '/tickets/:ticketId/transitions',
  authenticate,
  validate({ params: ticketIdParamsSchema, body: transitionBodySchema }),
  asyncHandler(controller.transition)
);

router.post(
  '/tickets/:ticketId/feedback',
  authenticate,
  validate({ params: ticketIdParamsSchema, body: feedbackBodySchema }),
  asyncHandler(submitFeedback)
);

router.get(
  '/tickets/:ticketId',
  authenticate,
  validate({ params: ticketIdParamsSchema }),
  asyncHandler(controller.getById)
);

module.exports = {
  router,
};
