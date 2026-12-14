/**
 * Zod request schemas for the tickets module (spec 03 §3.5, ADD D.2).
 *
 * Malformed path ids are `400 VALIDATION_ERROR` here; unknown but well-formed
 * ids are resolved (and 404ed) in the service/access layer.
 */
const { z } = require('zod');
const { paginationSchema } = require('../../shared/pagination');
const {
  TICKET_STATUSES,
  TICKET_STATUS_VALUES,
  TICKET_PRIORITY_VALUES,
} = require('../../constants/ticketStatus');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'A valid 24-character identifier is required.');

/**
 * Parse a comma-separated enum query param (`status=OPEN,RESOLVED`).
 *
 * @param {string[]} allowed
 * @param {string} label
 * @returns {import('zod').ZodEffects<import('zod').ZodString, string[]>}
 */
function csvEnum(allowed, label) {
  return z
    .string()
    .superRefine((value, ctx) => {
      const parts = value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);

      if (parts.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `At least one ${label.toLowerCase()} is required.`,
        });
        return;
      }

      for (const part of parts) {
        if (!allowed.includes(part)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Unknown ${label.toLowerCase()} "${part}".`,
          });
        }
      }
    })
    .transform((value) => [
      ...new Set(
        value
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean)
      ),
    ]);
}

const createTicketSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(10, 'Subject must be at least 10 characters.')
    .max(150, 'Subject must be at most 150 characters.'),
  description: z
    .string()
    .trim()
    .min(20, 'Description must be at least 20 characters.')
    .max(5000, 'Description must be at most 5000 characters.'),
  categoryId: objectIdSchema,
  priority: z.enum([...TICKET_PRIORITY_VALUES]).optional(),
});

const ticketIdParamsSchema = z.object({
  ticketId: objectIdSchema,
});

const ticketListQuerySchema = paginationSchema.extend({
  status: csvEnum(TICKET_STATUS_VALUES, 'Status').optional(),
  priority: csvEnum(TICKET_PRIORITY_VALUES, 'Priority').optional(),
  categoryId: objectIdSchema.optional(),
  committeeId: objectIdSchema.optional(),
  scope: z.enum(['active', 'resolved']).optional(),
  // D.2: committee-only filter; the service ignores it for other roles.
  assignedToMe: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

const ticketSummaryQuerySchema = z
  .object({
    committeeId: objectIdSchema.optional(),
  })
  .passthrough();

const transitionBodySchema = z
  .object({
    toStatus: z.enum([...TICKET_STATUS_VALUES], {
      errorMap: () => ({ message: 'A valid target status is required.' }),
    }),
    reason: z.string().trim().min(15).max(1000).optional(),
    resolutionSummary: z.string().trim().min(20).max(3000).optional(),
  })
  .superRefine((value, ctx) => {
    if (
      (value.toStatus === TICKET_STATUSES.REOPENED ||
        value.toStatus === TICKET_STATUSES.WAITING_FOR_INFORMATION) &&
      !value.reason
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reason'],
        message: 'Reason is required (15-1000 characters).',
      });
    }

    if (value.toStatus === TICKET_STATUSES.RESOLVED && !value.resolutionSummary) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['resolutionSummary'],
        message: 'Resolution summary is required (20-3000 characters).',
      });
    }
  });

const assignmentBodySchema = z.object({
  assignedToId: objectIdSchema,
  note: z.string().trim().max(500, 'Note must be at most 500 characters.').optional(),
});

const priorityBodySchema = z.object({
  priority: z.enum([...TICKET_PRIORITY_VALUES], {
    errorMap: () => ({ message: 'A valid priority is required.' }),
  }),
});

// BE-10 / spec 03 §3.5: integer 1–5 rating, optional trimmed comment ≤1000.
const feedbackBodySchema = z.object({
  rating: z
    .number({ invalid_type_error: 'Rating must be a number.' })
    .int('Rating must be an integer.')
    .min(1, 'Rating must be between 1 and 5.')
    .max(5, 'Rating must be between 1 and 5.'),
  comment: z
    .string()
    .trim()
    .max(1000, 'Comment must be at most 1000 characters.')
    .optional(),
});

module.exports = {
  objectIdSchema,
  createTicketSchema,
  ticketIdParamsSchema,
  ticketListQuerySchema,
  ticketSummaryQuerySchema,
  transitionBodySchema,
  assignmentBodySchema,
  priorityBodySchema,
  feedbackBodySchema,
};
