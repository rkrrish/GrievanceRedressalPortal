/**
 * Standardized API error catalogue — spec 03 §3.6 plus ADD D.4.
 *
 * Shape: ERROR_CODES.<CODE> = { status, message }.
 * Throw via `new AppError(code)` or `new AppError(status, code, message, details)`.
 */
const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: { status: 400, message: 'Request validation failed.' },
  MALFORMED_JSON: { status: 400, message: 'Request body is not valid JSON.' },
  AUTH_INVALID_CREDENTIALS: { status: 401, message: 'Invalid email or password.' },
  AUTH_TOKEN_MISSING: { status: 401, message: 'Authentication token is missing.' },
  AUTH_TOKEN_EXPIRED: { status: 401, message: 'Authentication token is invalid or expired.' },
  AUTH_ACCOUNT_DEACTIVATED: { status: 403, message: 'This account has been deactivated.' },
  AUTH_PASSWORD_CHANGE_REQUIRED: {
    status: 403,
    message: 'You must change your temporary password before continuing.',
  },
  AUTH_CURRENT_PASSWORD_INCORRECT: { status: 400, message: 'Current password is incorrect.' },
  RBAC_FORBIDDEN: { status: 403, message: 'You are not allowed to perform this action.' },
  INTERNAL_NOTE_FORBIDDEN: {
    status: 403,
    message: 'Complainants cannot post or access internal committee notes.',
  },
  RESOURCE_NOT_FOUND: { status: 404, message: 'The requested resource was not found.' },
  ROUTE_NOT_FOUND: { status: 404, message: 'The requested route was not found.' },
  DUPLICATE_EMAIL: { status: 409, message: 'An account with this email already exists.' },
  TICKET_INVALID_TRANSITION: {
    status: 409,
    message: 'This status change is not allowed from the ticket’s current state.',
  },
  TICKET_REOPEN_POLICY_VIOLATION: {
    status: 409,
    message: 'The ticket cannot be reopened under the current policy.',
  },
  FEEDBACK_ALREADY_SUBMITTED: {
    status: 409,
    message: 'Feedback has already been submitted for this ticket.',
  },
  IMMUTABLE_RECORD: { status: 409, message: 'This record is immutable and cannot be changed.' },
  TICKET_CLOSED: { status: 409, message: 'This ticket is closed and can no longer be updated.' },
  CATEGORY_DUPLICATE: { status: 409, message: 'A category with this name already exists.' },
  USER_SELF_DEACTIVATION_FORBIDDEN: {
    status: 409,
    message: 'Administrators cannot deactivate their own account.',
  },
  ADMIN_LAST_ACTIVE_PROTECTED: {
    status: 409,
    message: 'The last active administrator cannot be removed or demoted.',
  },
  ASSIGNEE_INVALID: {
    status: 400,
    message: 'The selected assignee is not an active member of the ticket’s committee.',
  },
  CATEGORY_INACTIVE: { status: 400, message: 'The selected category is inactive.' },
  FILE_SIZE_EXCEEDED: {
    status: 413,
    message: 'An uploaded file exceeds the size or count limit.',
  },
  FILE_TYPE_NOT_ALLOWED: {
    status: 415,
    message: 'Only PDF, JPEG and PNG files are allowed.',
  },
  RATE_LIMIT_EXCEEDED: { status: 429, message: 'Too many requests. Please try again later.' },
  INTERNAL_SERVER_ERROR: { status: 500, message: 'An unexpected error occurred.' },
});

function getErrorDefinition(code) {
  return ERROR_CODES[code] || ERROR_CODES.INTERNAL_SERVER_ERROR;
}

module.exports = {
  ERROR_CODES,
  getErrorDefinition,
};
