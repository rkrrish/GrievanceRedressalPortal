/**
 * Zod request schemas for the conversations (messages) endpoints
 * (spec 03 §3.5, ADD D-20).
 *
 * Malformed path ids are `400 VALIDATION_ERROR`; unknown but well-formed ids
 * are resolved (and 404ed) by the tickets access gate.
 */
const { z } = require('zod');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'A valid 24-character identifier is required.');

const messageParamsSchema = z.object({
  ticketId: objectIdSchema,
});

const attachmentTicketParamsSchema = z.object({
  ticketId: objectIdSchema,
});

const attachmentParamsSchema = z.object({
  attachmentId: objectIdSchema,
});

// D-20: body 1–4000 trimmed; isInternal optional and defaults to false.
const postMessageBodySchema = z.object({
  body: z
    .string({ required_error: 'Message body is required.' })
    .trim()
    .min(1, 'Message body is required.')
    .max(4000, 'Message body must be at most 4000 characters.'),
  isInternal: z
    .boolean({ invalid_type_error: 'isInternal must be a boolean.' })
    .optional(),
});

module.exports = {
  attachmentParamsSchema,
  attachmentTicketParamsSchema,
  messageParamsSchema,
  postMessageBodySchema,
};
