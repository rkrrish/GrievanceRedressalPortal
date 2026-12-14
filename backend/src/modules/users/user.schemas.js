/**
 * Zod request schemas for the users module (BE-03).
 *
 * D-17/spec 03 §3.2.1: users may only change `phone` and `department` on their
 * own profile. `.strict()` turns role/email/isActive attempts into a
 * `400 VALIDATION_ERROR`.
 */
const { z } = require('zod');

const updateProfileSchema = z
  .object({
    phone: z
      .string()
      .trim()
      .max(20, 'Phone must be at most 20 characters.')
      .nullable()
      .optional(),
    department: z
      .string()
      .trim()
      .max(100, 'Department must be at most 100 characters.')
      .nullable()
      .optional(),
  })
  .strict();

module.exports = {
  updateProfileSchema,
};
