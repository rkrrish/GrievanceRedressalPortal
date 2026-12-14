/**
 * JWT access-token helpers (BE-03, ADD D-16 / spec 01 §1.3.3).
 *
 * Tokens are HS256 and carry `{ sub, role, tokenVersion }`. Role and committee
 * ids are never trusted from the token — `authenticate` always reloads the user
 * from MongoDB (D-16).
 */
const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const { UnauthorizedError } = require('../../shared/AppError');

const JWT_ALGORITHM = 'HS256';

function userId(user) {
  return String((user && (user._id ?? user.id)) || '');
}

/**
 * Sign a fresh access token for a user document.
 *
 * @param {object} user Mongoose user document (must have `_id`, `role`, `tokenVersion`)
 * @returns {string}
 */
function signAccessToken(user) {
  return jwt.sign(
    {
      role: user.role,
      tokenVersion: user.tokenVersion,
    },
    env.JWT_SECRET,
    {
      algorithm: JWT_ALGORITHM,
      subject: userId(user),
      expiresIn: env.JWT_EXPIRES_IN,
    }
  );
}

/**
 * Verify a token's signature and expiry. Any failure maps to the single
 * contract code `401 AUTH_TOKEN_EXPIRED` (spec 03 §3.6).
 *
 * @param {string} token
 * @returns {object} decoded payload
 */
function verifyAccessToken(token) {
  try {
    return jwt.verify(token, env.JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
  } catch (_error) {
    throw new UnauthorizedError('AUTH_TOKEN_EXPIRED');
  }
}

/**
 * Remaining lifetime of a freshly signed token, in seconds (D.1 `expiresIn`).
 *
 * @param {string} token
 * @returns {number|null}
 */
function expiresInSeconds(token) {
  const payload = jwt.decode(token);
  if (!payload || typeof payload.exp !== 'number' || typeof payload.iat !== 'number') {
    return null;
  }
  return payload.exp - payload.iat;
}

module.exports = {
  JWT_ALGORITHM,
  signAccessToken,
  verifyAccessToken,
  expiresInSeconds,
};
