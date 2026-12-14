/**
 * Zod request schemas for the auth module (BE-03).
 *
 * Password *strength* is enforced once by `shared/password.assertPasswordPolicy`
 * so login, change-password, admin reset and seed share the same rules.
 */
const { z } = require('zod');

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Email is required.')
    .max(150, 'Email must be at most 150 characters.')
    .email('A valid email address is required.'),
  password: z.string().min(1, 'Password is required.').max(64, 'Password is too long.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.').max(64),
  newPassword: z.string().min(1, 'New password is required.').max(64),
});

module.exports = {
  loginSchema,
  changePasswordSchema,
};
