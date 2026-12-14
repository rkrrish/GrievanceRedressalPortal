/**
 * Users module public interface (BE-02/BE-03/BE-04).
 *
 * Other modules import only this file (ADD D-10). `adminRouter` is mounted at
 * `/admin` by routes/v1; admin service functions stay private to the module.
 */
const {
  normalizeEmail,
  findById,
  findByEmail,
  findFirstAdmin,
  countsForStats,
  createUser,
  updateSelf,
  recordLogin,
  bumpTokenVersion,
  setPassword,
  listCommitteeMembers,
  findPublicProfiles,
} = require('./user.service');
const { toAuthUser } = require('./user.dto');
const { router, adminRouter } = require('./user.routes');

module.exports = {
  normalizeEmail,
  findById,
  findByEmail,
  findFirstAdmin,
  countsForStats,
  createUser,
  updateSelf,
  recordLogin,
  bumpTokenVersion,
  setPassword,
  listCommitteeMembers,
  findPublicProfiles,
  toAuthUser,
  router,
  adminRouter,
};
