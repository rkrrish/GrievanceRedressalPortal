/**
 * Zod request schemas for the catalog module (BE-05).
 *
 * Malformed path ids are rejected here as `400 VALIDATION_ERROR`; a valid but
 * unknown id is a `404 RESOURCE_NOT_FOUND` in the service.
 */
const { z } = require('zod');
const { paginationSchema } = require('../../shared/pagination');
const { TICKET_PRIORITY_VALUES } = require('../../constants/ticketStatus');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'A valid 24-character identifier is required.');

const prioritySchema = z.enum([...TICKET_PRIORITY_VALUES]);

const committeeIdParamsSchema = z.object({
  committeeId: objectIdSchema,
});

const categoryIdParamsSchema = z.object({
  categoryId: objectIdSchema,
});

const categoryListQuerySchema = paginationSchema.extend({
  includeInactive: z.enum(['true', 'false']).optional(),
});

const createCategorySchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required.').max(100, 'Name is too long.'),
    description: z
      .string()
      .trim()
      .max(500, 'Description must be at most 500 characters.')
      .nullable()
      .optional(),
    committeeId: objectIdSchema,
    defaultPriority: prioritySchema.optional(),
  })
  .strict();

const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required.').max(100, 'Name is too long.').optional(),
    description: z
      .string()
      .trim()
      .max(500, 'Description must be at most 500 characters.')
      .nullable()
      .optional(),
    defaultPriority: prioritySchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  });

module.exports = {
  objectIdSchema,
  committeeIdParamsSchema,
  categoryIdParamsSchema,
  categoryListQuerySchema,
  createCategorySchema,
  updateCategorySchema,
};
