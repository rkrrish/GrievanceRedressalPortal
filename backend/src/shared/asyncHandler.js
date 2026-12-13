/**
 * Wrap async Express handlers so rejected promises reach the error middleware.
 * Usage: `router.get('/', asyncHandler(async (req, res) => { ... }))`.
 */
function asyncHandler(fn) {
  return function wrappedAsyncHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
