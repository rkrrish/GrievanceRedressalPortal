/**
 * Identity service (BE-02). Internal lookups/creation consumed by the seed
 * script now and by auth/admin management in later tickets.
 *
 * Services never touch req/res; errors are thrown as AppError instances.
 */
const { ROLES } = require('../../constants/roles');
const { ValidationError } = require('../../shared/AppError');
const { assertPasswordPolicy, hashPassword } = require('../../shared/password');
const { User } = require('./user.model');

function normalizeEmail(email) {
  return String(email || '')
    .trim()
    .toLowerCase();
}

function withPasswordOption(query, { includePassword = false } = {}) {
  return includePassword ? query.select('+passwordHash') : query;
}

/**
 * Find a user by id.
 *
 * @param {string|import('mongoose').Types.ObjectId} id
 * @param {{includePassword?: boolean}} [options]
 * @returns {Promise<object|null>}
 */
function findById(id, options = {}) {
  if (!id) return Promise.resolve(null);
  return withPasswordOption(User.findById(id), options).exec();
}

/**
 * Find a user by email (case-insensitive).
 *
 * @param {string} email
 * @param {{includePassword?: boolean}} [options]
 * @returns {Promise<object|null>}
 */
function findByEmail(email, options = {}) {
  const normalized = normalizeEmail(email);
  if (!normalized) return Promise.resolve(null);
  return withPasswordOption(User.findOne({ email: normalized }), options).exec();
}

/**
 * Return the first administrator account, if one exists.
 *
 * @returns {Promise<object|null>}
 */
function findFirstAdmin() {
  return User.findOne({ role: ROLES.ADMIN }).exec();
}

/**
 * Create a user with a validated temporary password.
 *
 * The plain-text password is never stored; it is hashed with bcrypt-12.
 *
 * @param {object} data
 * @param {string} data.name
 * @param {string} data.email
 * @param {string} data.password plain-text password (policy enforced)
 * @param {string} data.role
 * @param {string} data.designation
 * @param {string|null} [data.department]
 * @param {string|null} [data.institutionalId]
 * @param {string|null} [data.phone]
 * @param {Array<string|import('mongoose').Types.ObjectId>} [data.committeeIds]
 * @param {boolean} [data.isActive]
 * @param {boolean} [data.mustChangePassword]
 * @param {number} [data.tokenVersion]
 * @returns {Promise<object>} the created Mongoose document
 */
async function createUser({
  name,
  email,
  password,
  role,
  designation,
  department = null,
  institutionalId = null,
  phone = null,
  committeeIds = [],
  isActive = true,
  mustChangePassword = true,
  tokenVersion = 0,
} = {}) {
  if (!password) {
    throw new ValidationError('A temporary password is required to create a user.', [
      { field: 'password', message: 'Password is required.' },
    ]);
  }

  assertPasswordPolicy(password);
  const passwordHash = await hashPassword(password);

  return User.create({
    name,
    email: normalizeEmail(email),
    passwordHash,
    role,
    designation,
    department,
    institutionalId,
    phone,
    committeeIds,
    isActive,
    mustChangePassword,
    tokenVersion,
  });
}

module.exports = {
  normalizeEmail,
  findById,
  findByEmail,
  findFirstAdmin,
  createUser,
};
