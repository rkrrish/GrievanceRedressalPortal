/**
 * Authentication service (BE-03).
 *
 * Holds login, password change and logout logic. Services never touch req/res;
 * HTTP concerns stay in the controller. Audit writes use the audit module's
 * public interface and follow D-16/D-18.
 */
const { AppError, ForbiddenError, UnauthorizedError, ValidationError } = require('../../shared/AppError');
const { assertPasswordPolicy, comparePassword } = require('../../shared/password');
const audit = require('../audit');
const users = require('../users');
const { signAccessToken, expiresInSeconds } = require('./auth.token');

// D-16: burn a bcrypt comparison even for unknown emails so response timing does
// not reveal whether an account exists. This is a static, unusable hash.
const DUMMY_PASSWORD_HASH = '$2a$12$IWRTphdTzK9EMBlCMwF0buwrQm5bm6DCYMZzFy42mYLPGVznPvK/S';

async function recordFailedLogin(email, req) {
  await audit.record({
    actor: null,
    action: 'AUTH_LOGIN_FAILED',
    targetType: 'AUTH',
    targetId: null,
    // D-16/D-18: failed logins may record the attempted email, never a password.
    metadata: { email: users.normalizeEmail(email) },
    req,
  });
}

function loginResult(user) {
  const accessToken = signAccessToken(user);
  return {
    accessToken,
    expiresIn: expiresInSeconds(accessToken),
    user: users.toAuthUser(user),
  };
}

/**
 * Authenticate an email/password pair (D-16).
 *
 * @param {{email: string, password: string, req?: object}} input
 * @returns {Promise<{accessToken: string, expiresIn: number, user: object}>}
 */
async function login({ email, password, req }) {
  const user = await users.findByEmail(email, { includePassword: true });

  if (!user) {
    await comparePassword(password, DUMMY_PASSWORD_HASH);
    await recordFailedLogin(email, req);
    throw new UnauthorizedError('AUTH_INVALID_CREDENTIALS');
  }

  const passwordMatches = await comparePassword(password, user.passwordHash);

  if (!passwordMatches) {
    await recordFailedLogin(email, req);
    throw new UnauthorizedError('AUTH_INVALID_CREDENTIALS');
  }

  // D-16: deactivated accounts are only revealed after the password verifies.
  if (!user.isActive) {
    await recordFailedLogin(email, req);
    throw new ForbiddenError('AUTH_ACCOUNT_DEACTIVATED');
  }

  const loggedIn = await users.recordLogin(user._id);
  await audit.record({
    actor: loggedIn,
    actorRole: loggedIn.role,
    action: 'AUTH_LOGIN_SUCCESS',
    targetType: 'AUTH',
    targetId: loggedIn._id,
    req,
  });

  return loginResult(loggedIn);
}

/**
 * Change the current user's password and rotate their token version.
 *
 * @param {{userId: string, currentPassword: string, newPassword: string, req?: object}} input
 * @returns {Promise<{accessToken: string, expiresIn: number, user: object}>}
 */
async function changePassword({ userId, currentPassword, newPassword, req }) {
  const user = await users.findById(userId, { includePassword: true });
  if (!user) {
    throw new UnauthorizedError('AUTH_TOKEN_EXPIRED');
  }

  const currentMatches = await comparePassword(currentPassword, user.passwordHash);
  if (!currentMatches) {
    throw new AppError('AUTH_CURRENT_PASSWORD_INCORRECT');
  }

  assertPasswordPolicy(newPassword);

  if (newPassword === currentPassword) {
    throw new ValidationError('The new password must be different from the current password.', [
      { field: 'newPassword', message: 'New password must differ from the current password.' },
    ]);
  }

  const updated = await users.setPassword(userId, newPassword, {
    mustChangePassword: false,
    bumpTokenVersion: true,
  });

  await audit.record({
    actor: updated,
    actorRole: updated.role,
    action: 'AUTH_PASSWORD_CHANGED',
    targetType: 'AUTH',
    targetId: updated._id,
    req,
  });

  return loginResult(updated);
}

/**
 * Revoke every outstanding token for the current user.
 *
 * @param {{userId: string, req?: object}} input
 * @returns {Promise<object|null>}
 */
async function logout({ userId, req }) {
  const updated = await users.bumpTokenVersion(userId);
  if (!updated) {
    throw new UnauthorizedError('AUTH_TOKEN_EXPIRED');
  }

  await audit.record({
    actor: updated,
    actorRole: updated.role,
    action: 'AUTH_LOGOUT',
    targetType: 'AUTH',
    targetId: updated._id,
    req,
  });

  return updated;
}

/**
 * @param {object} user fresh request user
 * @returns {object} AuthUser
 */
function me(user) {
  return users.toAuthUser(user);
}

module.exports = {
  login,
  changePassword,
  logout,
  me,
};
