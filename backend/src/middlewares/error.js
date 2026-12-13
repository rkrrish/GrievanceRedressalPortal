/**
 * Central error serializer (spec 03 §3.1/§3.6, ADD D.4).
 *
 * Maps framework errors into the standard error envelope:
 *   { success:false, error:{ code, message, details?, requestId, stack? } }
 * `stack` is only present outside production and never for operational errors.
 */
const { AppError } = require('../shared/AppError');
const { ERROR_CODES } = require('../constants/errorCodes');
const env = require('../config/env');
const logger = require('../shared/logger');

function isProduction() {
  return (process.env.NODE_ENV || env.NODE_ENV) === 'production';
}

function zodDetails(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'request',
    message: issue.message,
  }));
}

function mongooseValidationDetails(error) {
  return Object.values(error.errors || {}).map((item) => ({
    field: item.path || 'value',
    message: item.message,
  }));
}

function normalizeError(err) {
  if (err instanceof AppError) {
    return {
      status: err.httpStatus,
      code: err.code,
      message: err.message,
      details: err.details,
      operational: true,
    };
  }

  // Zod errors thrown outside the validate middleware (e.g. service code).
  if (err && err.name === 'ZodError' && Array.isArray(err.issues)) {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: ERROR_CODES.VALIDATION_ERROR.message,
      details: zodDetails(err),
      operational: true,
    };
  }

  if (err && err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE' || err.code === 'LIMIT_FILE_COUNT') {
      return {
        status: 413,
        code: 'FILE_SIZE_EXCEEDED',
        message: ERROR_CODES.FILE_SIZE_EXCEEDED.message,
        details: [{ field: 'files', message: err.message }],
        operational: true,
      };
    }
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Upload request is invalid.',
      details: [{ field: 'files', message: err.message }],
      operational: true,
    };
  }

  if (
    err &&
    (err.type === 'entity.parse.failed' ||
      (err instanceof SyntaxError && err.status === 400 && 'body' in err))
  ) {
    return {
      status: 400,
      code: 'MALFORMED_JSON',
      message: ERROR_CODES.MALFORMED_JSON.message,
      operational: true,
    };
  }

  if (err && err.type === 'entity.too.large') {
    return {
      status: 413,
      code: 'FILE_SIZE_EXCEEDED',
      message: 'Request body is too large.',
      operational: true,
    };
  }

  if (err && err.name === 'CastError') {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: ERROR_CODES.VALIDATION_ERROR.message,
      details: [{ field: err.path || 'value', message: 'Invalid identifier or field value.' }],
      operational: true,
    };
  }

  if (err && err.name === 'ValidationError' && err.errors) {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: ERROR_CODES.VALIDATION_ERROR.message,
      details: mongooseValidationDetails(err),
      operational: true,
    };
  }

  if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || err.keyPattern || {})[0] || 'value';
    const isCategory = field === 'name';
    return {
      status: 409,
      code: isCategory ? 'CATEGORY_DUPLICATE' : 'DUPLICATE_EMAIL',
      message: isCategory
        ? ERROR_CODES.CATEGORY_DUPLICATE.message
        : ERROR_CODES.DUPLICATE_EMAIL.message,
      details: [{ field, message: 'This value is already in use.' }],
      operational: true,
    };
  }

  return {
    status: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: ERROR_CODES.INTERNAL_SERVER_ERROR.message,
    operational: false,
  };
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const normalized = normalizeError(err);
  const requestId = req.id || (res.locals && res.locals.requestId) || 'unknown';

  if (normalized.status >= 500) {
    logger.error('Unhandled request error', {
      requestId,
      method: req.method,
      path: req.originalUrl,
      error: err,
    });
  } else if (normalized.status === 429) {
    logger.warn('Rate limit exceeded', { requestId, method: req.method, path: req.originalUrl });
  } else {
    logger.debug('Request rejected', {
      requestId,
      method: req.method,
      path: req.originalUrl,
      code: normalized.code,
    });
  }

  const errorBody = {
    code: normalized.code,
    message: normalized.message,
    requestId,
  };

  if (normalized.details !== undefined && normalized.details !== null) {
    errorBody.details = normalized.details;
  }

  if (!normalized.operational && !isProduction() && err && err.stack) {
    errorBody.stack = err.stack;
  }

  return res.status(normalized.status).json({ success: false, error: errorBody });
}

module.exports = errorHandler;
