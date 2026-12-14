/**
 * Users module routes.
 *
 * - `/users` (BE-03): the caller's own profile.
 * - `/admin/users` (BE-04): ADMIN-only user management. The router is mounted
 *   at `/admin` by routes/v1 so the public paths match ADD D.2 exactly.
 */
const express = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const validate = require('../../middlewares/validate');
const { authenticate } = require('../../middlewares/auth');
const requireRole = require('../../middlewares/rbac');
const { ROLES } = require('../../constants/roles');
const {
  updateProfileSchema,
  listAdminUsersQuerySchema,
  createAdminUserSchema,
  updateAdminUserSchema,
  resetPasswordSchema,
  userIdParamSchema,
} = require('./user.schemas');
const controller = require('./user.controller');

const router = express.Router();

router.patch('/me', authenticate, validate({ body: updateProfileSchema }), asyncHandler(controller.updateMe));

const adminRouter = express.Router();

adminRouter.use(authenticate, requireRole(ROLES.ADMIN));

adminRouter.get(
  '/users',
  validate({ query: listAdminUsersQuerySchema }),
  asyncHandler(controller.listAdminUsers)
);
adminRouter.post(
  '/users',
  validate({ body: createAdminUserSchema }),
  asyncHandler(controller.createAdminUser)
);
adminRouter.patch(
  '/users/:userId',
  validate({ params: userIdParamSchema, body: updateAdminUserSchema }),
  asyncHandler(controller.updateAdminUser)
);
adminRouter.post(
  '/users/:userId/reset-password',
  validate({ params: userIdParamSchema, body: resetPasswordSchema }),
  asyncHandler(controller.resetAdminUserPassword)
);

module.exports = {
  router,
  adminRouter,
};
