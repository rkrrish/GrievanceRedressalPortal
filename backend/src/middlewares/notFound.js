/**
 * Terminal 404 handler. Its error flows into the central error middleware so
 * every failure uses the same envelope.
 */
const { AppError } = require('../shared/AppError');

function notFound(req, _res, next) {
  next(
    new AppError(404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.originalUrl} was not found.`)
  );
}

module.exports = notFound;
