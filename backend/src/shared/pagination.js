/**
 * List pagination parser (ADD D-25): page >= 1, 1 <= limit <= 50,
 * newest-first sorting is applied by each list service.
 */
const { z } = require('zod');
const { ValidationError } = require('./AppError');

const paginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .passthrough();

function parsePagination(query = {}) {
  const parsed = paginationSchema.safeParse(query);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'query',
      message: issue.message,
    }));
    throw new ValidationError('Invalid pagination parameters.', details);
  }

  const { page, limit } = parsed.data;
  return { page, limit, skip: (page - 1) * limit };
}

module.exports = {
  parsePagination,
  paginationSchema,
};
