/**
 * Reporting routes (BE-13). Mounted at `/admin` by routes/v1; ADMIN only.
 */
const express = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const { authenticate } = require('../../middlewares/auth');
const requireRole = require('../../middlewares/rbac');
const { ROLES } = require('../../constants/roles');
const controller = require('./reporting.controller');

const router = express.Router();

router.use(authenticate, requireRole(ROLES.ADMIN));

router.get('/stats', asyncHandler(controller.getAdminStats));

module.exports = {
  router,
};
