/**
 * Client-side mirror of the password rules in spec 03 §3.5 / Addendum D-16.
 * The backend remains authoritative; this only gives immediate field feedback.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 64;

export const PASSWORD_POLICY_MESSAGE =
  'Use 8–64 characters with at least one uppercase letter, one lowercase letter, one number and one special character.';

/**
 * @param {string} password
 * @returns {string|null} the first policy violation, or null when valid
 */
export function validatePassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    return 'Password is required.';
  }
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    return `Password must be ${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} characters.`;
  }
  if (!/[A-Z]/.test(password)) return 'Password must contain an uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must contain a lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must contain a number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must contain a special character.';
  return null;
}

/**
 * Validate the change-password form.
 *
 * @param {{currentPassword: string, newPassword: string, confirmPassword: string}} values
 * @returns {{currentPassword?: string, newPassword?: string, confirmPassword?: string}}
 */
export function validateChangePasswordForm({ currentPassword, newPassword, confirmPassword }) {
  const errors = {};

  if (!currentPassword) {
    errors.currentPassword = 'Current password is required.';
  }

  const policyError = validatePassword(newPassword);
  if (policyError) {
    errors.newPassword = policyError;
  } else if (newPassword === currentPassword) {
    errors.newPassword = 'New password must differ from the current password.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Please confirm the new password.';
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}
