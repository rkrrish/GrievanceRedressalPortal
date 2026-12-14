/**
 * Audit admin routes (BE-13). Mounted at `/admin` by routes/v1.
 *
 * Read-only by design (spec 02 §2.3 layer 2): no PUT/PATCH/DELETE exists.
 */
const express = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const validate = require('../../middlewares/validate');
const { authenticate } = require('../../middlewares/auth');
const requireRole = require('../../middlewares/rbac');
const { ROLES } = require('../../constants/roles');
const { auditLogQuerySchema, auditLogExportQuerySchema } = require('./audit.schemas');
const controller = require('./audit.controller');

const adminRouter = express.Router();

adminRouter.use(authenticate, requireRole(ROLES.ADMIN));

adminRouter.get(
  '/audit-logs',
  validate({ query: auditLogQuerySchema }),
  asyncHandler(controller.listAuditLogs)
);
adminRouter.get(
  '/audit-logs/export',
  validate({ query: auditLogExportQuerySchema }),
  asyncHandler(controller.exportAuditLogs)
);

module.exports = {
  adminRouter,
};
