/**
 * Global request limiter (ADD D-16/G-17): 300 requests / 15 minutes / IP by
 * default. Values are env-driven so tests can lower them safely.
 */
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { RateLimitError } = require('../shared/AppError');

function buildLimiter({ windowMs = env.RATE_LIMIT_WINDOW_MS, max = env.RATE_LIMIT_MAX } = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new RateLimitError()),
  });
}

const globalLimiter = buildLimiter();

module.exports = {
  buildLimiter,
  globalLimiter,
};
