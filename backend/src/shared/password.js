/**
 * Password policy and hashing helpers (BE-02, ADD D-02/D-24, spec 03 §3.5).
 *
 * Centralised so seed, admin user management and auth all apply the exact
 * same policy. `assertPasswordPolicy` throws a 400 VALIDATION_ERROR; callers
 * never write HTTP responses themselves.
 */
const bcrypt = require('bcryptjs');
const { ValidationError } = require('./AppError');

const BCRYPT_ROUNDS = 12;

// 8–64 chars, at least one uppercase, one lowercase, one number, one special.
const PASSWORD_POLICY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/;

const PASSWORD_POLICY_MESSAGE =
  'Password must be 8–64 characters and include at least one uppercase letter, ' +
  'one lowercase letter, one number, and one special character.';

/**
 * Validate a plain-text password against the institutional policy.
 *
 * @param {unknown} password
 * @returns {string} the original password when valid
 * @throws {ValidationError} 400 VALIDATION_ERROR when invalid
 */
function assertPasswordPolicy(password) {
  if (typeof password !== 'string' || !PASSWORD_POLICY_REGEX.test(password)) {
    throw new ValidationError(PASSWORD_POLICY_MESSAGE, [
      { field: 'password', message: PASSWORD_POLICY_MESSAGE },
    ]);
  }
  return password;
}

/**
 * Hash a plain-text password with bcrypt (12 rounds, ADD D-02).
 *
 * @param {string} password
 * @param {number} [rounds]
 * @returns {Promise<string>}
 */
function hashPassword(password, rounds = BCRYPT_ROUNDS) {
  return bcrypt.hash(password, rounds);
}

/**
 * Compare a plain-text password with a stored bcrypt hash.
 *
 * @param {string} password
 * @param {string} passwordHash
 * @returns {Promise<boolean>}
 */
function comparePassword(password, passwordHash) {
  if (!password || !passwordHash) return Promise.resolve(false);
  return bcrypt.compare(password, passwordHash);
}

module.exports = {
  BCRYPT_ROUNDS,
  PASSWORD_POLICY_REGEX,
  PASSWORD_POLICY_MESSAGE,
  assertPasswordPolicy,
  hashPassword,
  comparePassword,
};
