/**
 * Authentication middleware (BE-03, ADD D-16 order).
 *
 *   1. verify the JWT signature/expiry
 *   2. load the user from MongoDB (role & committeeIds always come from the DB)
 *   3. reject deactivated accounts
 *   4. reject a stale `tokenVersion` (logout / password change / reset)
 *   5. enforce the temporary-password gate
 *
 * `req.user` is always the fresh, password-free Mongoose document.
 * Module lookups are required lazily so `modules/users` and `modules/auth` can
 * wire their routers without a load-time cycle.
 */
const { UnauthorizedError, ForbiddenError } = require('../shared/AppError');

// D-16: routes still usable while `mustChangePassword` is true.
const PASSWORD_GATE_EXEMPT_PATHS = Object.freeze(
  new Set(['/api/v1/auth/me', '/api/v1/auth/change-password', '/api/v1/auth/logout'])
);

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function extractBearerToken(req) {
  const header = typeof req.get === 'function' ? req.get('authorization') : req.headers?.authorization;
  if (!header || typeof header !== 'string') return null;

  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

function currentPath(req) {
  const requestPath = `${req.baseUrl || ''}${req.path || ''}`;
  return requestPath.replace(/\/+$/, '') || '/';
}

function isPasswordGateExempt(req) {
  return PASSWORD_GATE_EXEMPT_PATHS.has(currentPath(req));
}

async function authenticate(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new UnauthorizedError('AUTH_TOKEN_MISSING');
    }

    const { verifyAccessToken } = require('../modules/auth');
    const payload = verifyAccessToken(token);

    if (!payload || !payload.sub || !OBJECT_ID_PATTERN.test(String(payload.sub))) {
      throw new UnauthorizedError('AUTH_TOKEN_EXPIRED');
    }

    const users = require('../modules/users');
    const user = await users.findById(payload.sub);

    if (!user) {
      throw new UnauthorizedError('AUTH_TOKEN_EXPIRED');
    }

    if (!user.isActive) {
      throw new ForbiddenError('AUTH_ACCOUNT_DEACTIVATED');
    }

    if (Number(payload.tokenVersion) !== Number(user.tokenVersion)) {
      throw new UnauthorizedError('AUTH_TOKEN_EXPIRED');
    }

    if (user.mustChangePassword && !isPasswordGateExempt(req)) {
      throw new ForbiddenError('AUTH_PASSWORD_CHANGE_REQUIRED');
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  authenticate,
  PASSWORD_GATE_EXEMPT_PATHS,
};
