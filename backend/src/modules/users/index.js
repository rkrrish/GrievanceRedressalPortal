/**
 * Users module public interface (BE-02).
 *
 * Other modules import only this file (ADD D-10). HTTP routes for profile and
 * admin management belong to later tickets (BE-03/BE-04).
 */
const { findById, findByEmail, findFirstAdmin, createUser } = require('./user.service');

module.exports = {
  findById,
  findByEmail,
  findFirstAdmin,
  createUser,
};
