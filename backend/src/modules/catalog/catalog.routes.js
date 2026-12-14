/**
 * Catalog routes (BE-05, spec 03 §3.2.2 + ADD D.2).
 *
 * Mounted at the API v1 root because the public paths are `/committees` and
 * `/categories` (not a `/catalog` prefix).
 */
const express = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const { paginationSchema } = require('../../shared/pagination');
const validate = require('../../middlewares/validate');
const { authenticate } = require('../../middlewares/auth');
const requireRole = require('../../middlewares/rbac');
const { ROLES } = require('../../constants/roles');
const {
  committeeIdParamsSchema,
  categoryIdParamsSchema,
  categoryListQuerySchema,
  createCategorySchema,
  updateCategorySchema,
} = require('./catalog.schemas');
const controller = require('./catalog.controller');

const router = express.Router();

router.get(
  '/committees',
  authenticate,
  validate({ query: paginationSchema }),
  asyncHandler(controller.listCommittees)
);

router.get(
  '/committees/:committeeId/members',
  authenticate,
  requireRole(ROLES.ADMIN, ROLES.COMMITTEE_FACULTY),
  validate({ params: committeeIdParamsSchema }),
  asyncHandler(controller.listCommitteeMembers)
);

router.get(
  '/categories',
  authenticate,
  validate({ query: categoryListQuerySchema }),
  asyncHandler(controller.listCategories)
);

router.post(
  '/categories',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate({ body: createCategorySchema }),
  asyncHandler(controller.createCategory)
);

router.patch(
  '/categories/:categoryId',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate({ params: categoryIdParamsSchema, body: updateCategorySchema }),
  asyncHandler(controller.updateCategory)
);

module.exports = {
  router,
};
