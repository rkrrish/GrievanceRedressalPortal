/**
 * Users module public interface (BE-02/BE-03).
 *
 * Other modules import only this file (ADD D-10). Admin management routes are
 * added by BE-04.
 */
const {
  normalizeEmail,
  findById,
  findByEmail,
  findFirstAdmin,
  createUser,
  updateSelf,
  recordLogin,
  bumpTokenVersion,
  setPassword,
  listCommitteeMembers,
} = require('./user.service');
const { toAuthUser } = require('./user.dto');
const { router } = require('./user.routes');

module.exports = {
  normalizeEmail,
  findById,
  findByEmail,
  findFirstAdmin,
  createUser,
  updateSelf,
  recordLogin,
  bumpTokenVersion,
  setPassword,
  listCommitteeMembers,
  toAuthUser,
  router,
};
