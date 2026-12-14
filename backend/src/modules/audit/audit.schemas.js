/**
 * Zod query schemas for the admin audit endpoints (BE-13).
 *
 * Filters follow the BE-13 contract: `action` (single or CSV),
 * `actorId`, `targetType`, `from`, `to`, plus `page`/`limit` (D-25).
 * `from`/`to` accept any ISO-8601 date string and are applied inclusively.
 */
const { z } = require('zod');
const { AUDIT_ACTION_VALUES } = require('../../constants/auditActions');
const { AUDIT_TARGET_TYPES } = require('./audit.model');

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

const objectIdSchema = z
  .string()
  .regex(OBJECT_ID_PATTERN, 'A valid identifier is required.');

const isoDateSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => !Number.isNaN(Date.parse(value)), 'A valid ISO-8601 date is required.');

const actionFilterSchema = z
  .string()
  .trim()
  .transform((value) =>
    value
      .split(',')
      .map((action) => action.trim())
      .filter(Boolean)
  )
  .refine(
    (actions) =>
      actions.length > 0 && actions.every((action) => AUDIT_ACTION_VALUES.includes(action)),
    'Unknown audit action.'
  );

const baseQueryShape = {
  action: actionFilterSchema.optional(),
  actorId: objectIdSchema.optional(),
  targetType: z.enum(AUDIT_TARGET_TYPES).optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
};

const auditLogQuerySchema = z.object(baseQueryShape).strict();

const auditLogExportQuerySchema = z
  .object({
    ...baseQueryShape,
    format: z.enum(['csv', 'json']).default('csv'),
  })
  .strict();

module.exports = {
  auditLogQuerySchema,
  auditLogExportQuerySchema,
};
