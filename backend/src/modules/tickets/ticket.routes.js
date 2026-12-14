/**
 * Ticket routes (BE-06, spec 03 §3.2.3 + ADD D.2).
 *
 * Mounted at the API v1 root because the public paths are `/tickets…`.
 * `/tickets/summary` is declared before `/tickets/:ticketId` so the literal
 * path can never be captured as an id.
 */
const express = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const validate = require('../../middlewares/validate');
const { authenticate } = require('../../middlewares/auth');
const requireRole = require('../../middlewares/rbac');
const { ROLES } = require('../../constants/roles');
const {
  createTicketSchema,
  ticketIdParamsSchema,
  ticketListQuerySchema,
  ticketSummaryQuerySchema,
} = require('./ticket.schemas');
const controller = require('./ticket.controller');

const router = express.Router();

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
  '/tickets/:ticketId',
  authenticate,
  validate({ params: ticketIdParamsSchema }),
  asyncHandler(controller.getById)
);

module.exports = {
  router,
};
