/**
 * Identity service (BE-02). Internal lookups/creation consumed by the seed
 * script now and by auth/admin management in later tickets.
 *
 * Services never touch req/res; errors are thrown as AppError instances.
 */
const { ROLES, COMMITTEE_ROLES } = require('../../constants/roles');
const { ValidationError } = require('../../shared/AppError');
const { assertPasswordPolicy, hashPassword } = require('../../shared/password');
const { User } = require('./user.model');
const { toCommitteeMember } = require('./user.dto');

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

/**
 * Update the only profile fields a user may change about themselves (BE-03,
 * spec 03 §3.2.1). Service-level field filtering keeps role/email/isActive
 * immutable even if a schema guard is bypassed.
 *
 * @param {string} id
 * @param {{phone?: string|null, department?: string|null}} fields
 * @returns {Promise<object|null>}
 */
function updateSelf(id, fields = {}) {
  const update = {};

  if (Object.prototype.hasOwnProperty.call(fields, 'phone')) {
    update.phone = fields.phone ?? null;
  }
  if (Object.prototype.hasOwnProperty.call(fields, 'department')) {
    update.department = fields.department ?? null;
  }

  if (Object.keys(update).length === 0) {
    return findById(id);
  }

  return User.findByIdAndUpdate(
    id,
    { $set: update },
    { new: true, runValidators: true }
  ).exec();
}

/**
 * Record a successful login (BE-03 AC-1).
 *
 * @param {string} id
 * @param {Date} [at]
 * @returns {Promise<object|null>}
 */
function recordLogin(id, at = new Date()) {
  return User.findByIdAndUpdate(
    id,
    { $set: { lastLoginAt: at } },
    { new: true, runValidators: true }
  ).exec();
}

/**
 * Invalidate every outstanding token for a user (BE-03 logout).
 *
 * @param {string} id
 * @returns {Promise<object|null>}
 */
function bumpTokenVersion(id) {
  return User.findByIdAndUpdate(id, { $inc: { tokenVersion: 1 } }, { new: true }).exec();
}

/**
 * Replace a user's password. Used by change-password (BE-03) and by the admin
 * password-reset flow (BE-04).
 *
 * @param {string} id
 * @param {string} password plain-text password (policy enforced)
 * @param {{mustChangePassword?: boolean, bumpTokenVersion?: boolean}} [options]
 * @returns {Promise<object|null>}
 */
async function setPassword(id, password, options = {}) {
  const { mustChangePassword = false, bumpTokenVersion: shouldBump = true } = options;

  assertPasswordPolicy(password);
  const passwordHash = await hashPassword(password);

  const update = { $set: { passwordHash, mustChangePassword } };
  if (shouldBump) {
    update.$inc = { tokenVersion: 1 };
  }

  return User.findByIdAndUpdate(id, update, { new: true, runValidators: true }).exec();
}

/**
 * List the assignable members of one committee (BE-05, ADD D.2/G-04).
 *
 * Only active `COMMITTEE_STUDENT` / `COMMITTEE_FACULTY` users whose
 * `committeeIds` contains the committee are returned, mapped to the
 * `CommitteeMember` DTO (never email or other personal fields).
 *
 * @param {string|import('mongoose').Types.ObjectId} committeeId
 * @returns {Promise<Array<{id: string, name: string, designation: string, role: string}>>}
 */
async function listCommitteeMembers(committeeId) {
  if (!committeeId) return [];

  const members = await User.find({
    committeeIds: committeeId,
    isActive: true,
    role: { $in: COMMITTEE_ROLES },
  }).sort({ name: 1, _id: 1 });

  return members.map(toCommitteeMember);
}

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
};
