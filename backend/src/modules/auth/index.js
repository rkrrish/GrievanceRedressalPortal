/**
 * Auth module public interface (BE-03).
 *
 * Every later route uses `authenticate` + `requireRole`; no module may import
 * this module's internals (ADD D-10).
 */
const { router } = require('./auth.routes');
const { authenticate } = require('../../middlewares/auth');
const requireRole = require('../../middlewares/rbac');
const { verifyAccessToken } = require('./auth.token');

module.exports = {
  router,
  authenticate,
  requireRole,
  verifyAccessToken,
};
