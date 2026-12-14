/**
 * Zod request schemas for the users module (BE-03 profile, BE-04 admin).
 *
 * D-17/spec 03 §3.2.1: users may only change `phone` and `department` on their
 * own profile. `.strict()` turns role/email/isActive attempts into a
 * `400 VALIDATION_ERROR`. Admin user-management schemas live below the profile
 * schema and share the same field rules.
 */
const { z } = require('zod');
const { ROLE_VALUES } = require('../../constants/roles');
const { NAME_PATTERN } = require('./user.model');

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

const objectIdSchema = z
  .string()
  .regex(OBJECT_ID_PATTERN, 'A valid identifier is required.');

const nameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters.')
  .max(100, 'Name must be at most 100 characters.')
  .regex(
    NAME_PATTERN,
    "Name may contain letters, spaces, dots, apostrophes and hyphens only."
  );

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email is required.')
  .max(150, 'Email must be at most 150 characters.')
  .email('A valid email address is required.');

const designationSchema = z
  .string()
  .trim()
  .min(2, 'Designation must be at least 2 characters.')
  .max(80, 'Designation must be at most 80 characters.');

function optionalText(max) {
  return z.string().trim().max(max).nullable().optional();
}

const temporaryPasswordSchema = z
  .string()
  .min(1, 'A temporary password is required.')
  .max(64, 'Password is too long.');

const updateProfileSchema = z
  .object({
    phone: optionalText(20),
    department: optionalText(100),
  })
  .strict();

// Query strings arrive as text; "false" must not coerce to true.
const booleanQuerySchema = z.enum(['true', 'false']).transform((value) => value === 'true');

const listAdminUsersQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(150).optional(),
    role: z.enum(ROLE_VALUES).optional(),
    committeeId: objectIdSchema.optional(),
    isActive: booleanQuerySchema.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  })
  .strict();

const createAdminUserSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    temporaryPassword: temporaryPasswordSchema,
    role: z.enum(ROLE_VALUES),
    designation: designationSchema,
    department: optionalText(100),
    institutionalId: optionalText(50),
    phone: optionalText(20),
    // Role/committee consistency (non-empty for committee roles, [] otherwise)
    // is enforced once in the service, where existing committees are checked.
    committeeIds: z.array(objectIdSchema).default([]),
  })
  .strict();

// D-17: email is immutable after creation, so it is deliberately absent here.
const updateAdminUserSchema = z
  .object({
    name: nameSchema.optional(),
    role: z.enum(ROLE_VALUES).optional(),
    designation: designationSchema.optional(),
    department: optionalText(100),
    institutionalId: optionalText(50),
    phone: optionalText(20),
    committeeIds: z.array(objectIdSchema).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

const resetPasswordSchema = z
  .object({
    temporaryPassword: temporaryPasswordSchema,
  })
  .strict();

const userIdParamSchema = z.object({
  userId: objectIdSchema,
});

module.exports = {
  updateProfileSchema,
  listAdminUsersQuerySchema,
  createAdminUserSchema,
  updateAdminUserSchema,
  resetPasswordSchema,
  userIdParamSchema,
};
