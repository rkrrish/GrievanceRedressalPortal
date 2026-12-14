/**
 * Reporting module public interface (BE-13).
 *
 * Other modules may only import this file (ADD D-10). `router` owns
 * `/admin/stats`; `getAdminStats` is exported for tests/consumers.
 */
const { getAdminStats } = require('./reporting.service');
const { router } = require('./reporting.routes');

module.exports = {
  getAdminStats,
  router,
};
