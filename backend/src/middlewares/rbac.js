/**
 * Role-based access control middleware (BE-03).
 *
 * Committee-scope rules are intentionally not implemented here — they belong to
 * the tickets that own those resources (D-13). This middleware only checks the
 * caller's role from the freshly loaded `req.user`.
 */
const { UnauthorizedError, ForbiddenError } = require('../shared/AppError');

/**
 * @param {...(string|string[])} allowedRoles
 * @returns {import('express').RequestHandler}
 */
function requireRole(...allowedRoles) {
  const roles = new Set(allowedRoles.flat());

  return function requireRoleRequest(req, _res, next) {
    if (!req.user) {
      return next(new UnauthorizedError('AUTH_TOKEN_MISSING'));
    }

    if (!roles.has(req.user.role)) {
      return next(new ForbiddenError('RBAC_FORBIDDEN'));
    }

    return next();
  };
}

module.exports = requireRole;
module.exports.requireRole = requireRole;
