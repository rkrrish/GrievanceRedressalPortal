/**
 * Application error type (BE-00 public interface).
 *
 * Preferred usage: `throw new AppError(404, 'RESOURCE_NOT_FOUND')`.
 * Convenience usage: `throw new AppError('RESOURCE_NOT_FOUND')` — the status
 * and default message are resolved from the catalogue in constants/errorCodes.
 *
 * Controllers/services never write error responses themselves; the central
 * error middleware serializes this object into the spec 03 §3.1 envelope.
 */
const { getErrorDefinition, ERROR_CODES } = require('../constants/errorCodes');

class AppError extends Error {
  constructor(httpStatus, code, message, details) {
    let status = httpStatus;
    let errorCode = code;
    let errorMessage = message;

    if (typeof httpStatus === 'string' && code === undefined) {
      errorCode = httpStatus;
      status = undefined;
    }

    if (status === undefined) {
      const definition = getErrorDefinition(errorCode);
      status = definition.status;
      if (errorMessage === undefined) {
        errorMessage = definition.message;
      }
    }

    if (errorMessage === undefined) {
      errorMessage = getErrorDefinition(errorCode).message;
    }

    super(errorMessage);
    this.name = this.constructor.name;
    this.httpStatus = status;
    this.status = status;
    this.code = errorCode;
    this.details = details;
    this.isOperational = true;
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

class ValidationError extends AppError {
  constructor(message = ERROR_CODES.VALIDATION_ERROR.message, details) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

class UnauthorizedError extends AppError {
  constructor(code = 'AUTH_TOKEN_MISSING', message) {
    super(code, undefined, message);
  }
}

class ForbiddenError extends AppError {
  constructor(code = 'RBAC_FORBIDDEN', message) {
    super(code, undefined, message);
  }
}

class NotFoundError extends AppError {
  constructor(message, code = 'RESOURCE_NOT_FOUND') {
    super(code, undefined, message);
  }
}

class ImmutableRecordError extends AppError {
  constructor(message = ERROR_CODES.IMMUTABLE_RECORD.message) {
    super(409, 'IMMUTABLE_RECORD', message);
  }
}

class RateLimitError extends AppError {
  constructor(message = ERROR_CODES.RATE_LIMIT_EXCEEDED.message) {
    super(429, 'RATE_LIMIT_EXCEEDED', message);
  }
}

module.exports = {
  AppError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ImmutableRecordError,
  RateLimitError,
};
