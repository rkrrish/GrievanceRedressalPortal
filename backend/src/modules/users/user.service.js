/**
 * Identity service (BE-02). Internal lookups/creation consumed by the seed
 * script now and by auth/admin management in later tickets.
 *
 * Services never touch req/res; errors are thrown as AppError instances.
 */
const { ROLES, ROLE_VALUES, COMMITTEE_ROLES } = require('../../constants/roles');
const { AppError, NotFoundError, ValidationError } = require('../../shared/AppError');
const { assertPasswordPolicy, hashPassword } = require('../../shared/password');
const { parsePagination } = require('../../shared/pagination');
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
 * Import the catalog module lazily: BE-05 adds `catalog → users` (committee
 * member lookup), so a top-level `users → catalog` require would create a
 * load-time cycle. Only the public interface is used (ADD D-10).
 */
function catalogModule() {
  return require('../catalog');
}

function normalizeCommitteeIds(committeeIds) {
  if (committeeIds == null) return [];
  return [...new Set(committeeIds.map((committeeId) => String(committeeId)))];
}

/**
 * Enforce spec 03 §3.5 / D-17: committee roles need a non-empty list of
 * existing committees; every other role must have `[]`.
 *
 * @param {string} role
 * @param {Array<string|import('mongoose').Types.ObjectId>} committeeIds
 * @returns {Promise<string[]>} the de-duplicated, validated ids
 */
async function assertCommitteeAssignment(role, committeeIds) {
  const ids = normalizeCommitteeIds(committeeIds);

  if (!COMMITTEE_ROLES.includes(role)) {
    if (ids.length > 0) {
      throw new ValidationError('committeeIds must be empty for non-committee roles.', [
        {
          field: 'committeeIds',
          message: 'Only committee roles may be assigned to committees.',
        },
      ]);
    }
    return [];
  }

  if (ids.length === 0) {
    throw new ValidationError('Committee members must belong to at least one committee.', [
      { field: 'committeeIds', message: 'At least one committee is required for this role.' },
    ]);
  }

  const committees = await catalogModule().listCommittees({ _id: { $in: ids } });
  const existing = new Set(committees.map((committee) => String(committee._id)));
  const unknown = ids.filter((id) => !existing.has(id));

  if (unknown.length > 0) {
    throw new ValidationError('One or more committees do not exist.', [
      { field: 'committeeIds', message: `Unknown committee id(s): ${unknown.join(', ')}.` },
    ]);
  }

  return ids;
}

/**
 * Create a user from the admin console (BE-04, spec 03 §3.3 Flow A).
 *
 * The temporary password is hashed by `createUser` and `mustChangePassword`
 * defaults to true, so the new account must rotate it at first login.
 *
 * @param {object} data create-body fields (see BE-04 contract)
 * @returns {Promise<object>} the created Mongoose document
 */
async function createAdminUser({
  name,
  email,
  temporaryPassword,
  role,
  designation,
  department = null,
  institutionalId = null,
  phone = null,
  committeeIds = [],
} = {}) {
  const normalizedEmail = normalizeEmail(email);

  // Friendly pre-check; the unique index still guards concurrent creates.
  const existing = await findByEmail(normalizedEmail);
  if (existing) {
    throw new AppError('DUPLICATE_EMAIL');
  }

  const validCommitteeIds = await assertCommitteeAssignment(role, committeeIds);

  return createUser({
    name,
    email: normalizedEmail,
    password: temporaryPassword,
    role,
    designation,
    department,
    institutionalId,
    phone,
    committeeIds: validCommitteeIds,
    mustChangePassword: true,
  });
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Paginated admin user search (BE-04, D-25).
 *
 * @param {object} query q, role, committeeId, isActive, page, limit
 * @returns {Promise<{items: object[], total: number, page: number, limit: number}>}
 */
async function listAdminUsers(query = {}) {
  const { page, limit, skip } = parsePagination({ page: query.page, limit: query.limit });
  const filter = {};

  if (query.q) {
    const pattern = new RegExp(escapeRegExp(query.q), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }];
  }
  if (query.role) filter.role = query.role;
  if (query.committeeId) filter.committeeIds = query.committeeId;
  if (query.isActive !== undefined) filter.isActive = query.isActive;

  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).exec(),
    User.countDocuments(filter),
  ]);

  return { items, total, page, limit };
}

/**
 * Admin edit of another account (BE-04, D-17).
 *
 * Returns the before/after documents plus the audit action the controller must
 * write (`USER_UPDATED`, `USER_DEACTIVATED`, `USER_REACTIVATED`, or null for a
 * no-op patch). `email` can never be changed here.
 *
 * @param {{userId: string, actorId: string, fields: object}} input
 * @returns {Promise<{user: object, before: object, action: string|null}>}
 */
async function updateAdminUser({ userId, actorId, fields = {} } = {}) {
  const user = await findById(userId);
  if (!user) {
    throw new NotFoundError('The requested user does not exist.');
  }

  const allowedFields = [
    'name',
    'role',
    'designation',
    'department',
    'institutionalId',
    'phone',
    'committeeIds',
    'isActive',
  ];

  const update = {};
  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(fields, field)) {
      update[field] = fields[field];
    }
  }

  const hasRole = Object.prototype.hasOwnProperty.call(update, 'role');
  const hasCommittees = Object.prototype.hasOwnProperty.call(update, 'committeeIds');
  const effectiveRole = hasRole ? update.role : user.role;
  const effectiveCommitteeIds = hasCommittees ? update.committeeIds : user.committeeIds;

  if (hasRole || hasCommittees) {
    update.committeeIds = await assertCommitteeAssignment(effectiveRole, effectiveCommitteeIds);
  }

  let action = 'USER_UPDATED';
  let bumpTokenVersion = false;

  const wantsDeactivate = update.isActive === false && user.isActive;
  const wantsReactivate = update.isActive === true && !user.isActive;

  if (wantsDeactivate) {
    if (String(user._id) === String(actorId)) {
      throw new AppError('USER_SELF_DEACTIVATION_FORBIDDEN');
    }
    if (user.role === ROLES.ADMIN) {
      const activeAdmins = await User.countDocuments({ role: ROLES.ADMIN, isActive: true });
      if (activeAdmins <= 1) {
        throw new AppError('ADMIN_LAST_ACTIVE_PROTECTED');
      }
    }
    action = 'USER_DEACTIVATED';
    bumpTokenVersion = true;
  } else if (wantsReactivate) {
    action = 'USER_REACTIVATED';
  }

  // D-17: demoting the last active admin is forbidden as well.
  if (
    user.role === ROLES.ADMIN &&
    user.isActive &&
    effectiveRole !== ROLES.ADMIN &&
    !wantsDeactivate
  ) {
    const activeAdmins = await User.countDocuments({ role: ROLES.ADMIN, isActive: true });
    if (activeAdmins <= 1) {
      throw new AppError('ADMIN_LAST_ACTIVE_PROTECTED');
    }
  }

  if (Object.keys(update).length === 0) {
    return { user, before: user, action: null };
  }

  const mongoUpdate = { $set: update };
  if (bumpTokenVersion) {
    mongoUpdate.$inc = { tokenVersion: 1 };
  }

  const updated = await User.findByIdAndUpdate(userId, mongoUpdate, {
    new: true,
    runValidators: true,
  }).exec();

  return { user: updated, before: user, action };
}

/**
 * Issue a new temporary password (BE-04, D-17): the account is forced to change
 * it and every outstanding token is invalidated.
 *
 * @param {{userId: string, temporaryPassword: string}} input
 * @returns {Promise<{user: object, before: object}>}
 */
async function resetAdminUserPassword({ userId, temporaryPassword } = {}) {
  const before = await findById(userId);
  if (!before) {
    throw new NotFoundError('The requested user does not exist.');
  }

  const user = await setPassword(userId, temporaryPassword, {
    mustChangePassword: true,
    bumpTokenVersion: true,
  });

  return { user, before };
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

/**
 * Batch-load the public profile of users by id (BE-07).
 *
 * The tickets module renders complainant/actor blocks from this map instead of
 * joining one user per ticket. Unknown ids are simply absent from the result;
 * `passwordHash` is never selected.
 *
 * @param {Array<string|import('mongoose').Types.ObjectId>} ids
 * @returns {Promise<Map<string, {id: string, name: string, designation: string,
 *   role: string, email: string|null, phone: string|null,
 *   department: string|null, institutionalId: string|null}>>}
 */
async function findPublicProfiles(ids = []) {
  const unique = [...new Set((ids || []).filter(Boolean).map((id) => String(id)))];
  if (unique.length === 0) return new Map();

  const profiles = await User.find({ _id: { $in: unique } })
    .select('name designation role email phone department institutionalId')
    .lean();

  return new Map(
    profiles.map((profile) => [
      String(profile._id),
      {
        id: String(profile._id),
        name: profile.name,
        designation: profile.designation,
        role: profile.role,
        email: profile.email ?? null,
        phone: profile.phone ?? null,
        department: profile.department ?? null,
        institutionalId: profile.institutionalId ?? null,
      },
    ])
  );
}

/**
 * Global user aggregates for the ADMIN stats endpoint (BE-13, D.1
 * `AdminStats`). `byRole` counts every account (active + inactive) and is
 * zero-filled for all five roles.
 *
 * @returns {Promise<{active: number, inactive: number, byRole: object}>}
 */
async function countsForStats() {
  const [active, inactive, roleRows] = await Promise.all([
    User.countDocuments({ isActive: true }),
    User.countDocuments({ isActive: false }),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
  ]);

  const byRole = {};
  for (const role of ROLE_VALUES) byRole[role] = 0;
  for (const row of roleRows) {
    if (byRole[row._id] !== undefined) byRole[row._id] = row.count;
  }

  return { active, inactive, byRole };
}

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
  assertCommitteeAssignment,
  createAdminUser,
  listAdminUsers,
  updateAdminUser,
  resetAdminUserPassword,
  listCommitteeMembers,
  findPublicProfiles,
};
