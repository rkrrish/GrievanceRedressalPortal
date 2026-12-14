/**
 * Users module routes (BE-03). Admin user management mounts here in BE-04.
 */
const express = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const validate = require('../../middlewares/validate');
const { authenticate } = require('../../middlewares/auth');
const { updateProfileSchema } = require('./user.schemas');
const controller = require('./user.controller');

const router = express.Router();

router.patch('/me', authenticate, validate({ body: updateProfileSchema }), asyncHandler(controller.updateMe));

module.exports = {
  router,
};
