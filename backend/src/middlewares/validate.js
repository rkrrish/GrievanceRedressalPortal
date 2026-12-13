/**
 * Zod request validation wrapper (BE-00 public interface).
 *
 * `validate({ body, query, params })` parses each supplied schema and replaces
 * the request property with the parsed value. Failures become
 * `400 VALIDATION_ERROR` with `details: [{ field, message }]`.
 */
const { ValidationError } = require('../shared/AppError');

function formatDetails(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'request',
    message: issue.message,
  }));
}

function setRequestValue(req, key, value) {
  // Express 4 exposes req.query as a prototype getter; define an own property so
  // controllers receive the parsed/coerced values without mutating the getter.
  Object.defineProperty(req, key, {
    value,
    writable: true,
    configurable: true,
    enumerable: true,
  });
}

function validate(schemas = {}) {
  return function validateRequest(req, _res, next) {
    try {
      for (const key of ['params', 'query', 'body']) {
        const schema = schemas[key];
        if (!schema) continue;

        const result = schema.safeParse(req[key] || {});
        if (!result.success) {
          return next(
            new ValidationError('Request validation failed.', formatDetails(result.error))
          );
        }
        setRequestValue(req, key, result.data);
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = validate;
