/**
 * Auth module routes (BE-03, spec 03 §3.2.1).
 *
 * The login limiter is 10 requests / 15 minutes / IP (D-16) and is mounted
 * before body validation so malformed guessing attempts still count.
 */
const express = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const rateLimit = require('../../middlewares/rateLimit');
const validate = require('../../middlewares/validate');
const { authenticate } = require('../../middlewares/auth');
const { loginSchema, changePasswordSchema } = require('./auth.schemas');
const controller = require('./auth.controller');

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;

const loginLimiter = rateLimit.buildLimiter({
  windowMs: LOGIN_WINDOW_MS,
  max: LOGIN_MAX_ATTEMPTS,
});

const router = express.Router();

router.post('/login', loginLimiter, validate({ body: loginSchema }), asyncHandler(controller.login));
router.post(
  '/change-password',
  authenticate,
  validate({ body: changePasswordSchema }),
  asyncHandler(controller.changePassword)
);
router.post('/logout', authenticate, asyncHandler(controller.logout));
router.get('/me', authenticate, asyncHandler(controller.me));

module.exports = {
  router,
  loginLimiter,
  LOGIN_WINDOW_MS,
  LOGIN_MAX_ATTEMPTS,
};
