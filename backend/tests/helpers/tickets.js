/**
 * Ticket test factory (BE-06 handoff contract).
 *
 * `createTicketAs(user, overrides)` creates a grievance through the public
 * tickets service, so later tickets (BE-07…BE-13) get realistic fixtures with
 * history + audit rows without duplicating HTTP setup.
 */
const catalog = require('../../src/modules/catalog');
const tickets = require('../../src/modules/tickets');

const DEFAULT_SUBJECT = 'Default grievance subject for tests';
const DEFAULT_DESCRIPTION =
  'Default grievance description used by the ticket test factory and long enough to pass validation.';

/**
 * @param {object} user fresh request user document (complainant)
 * @param {object} [overrides]
 * @param {string} [overrides.subject]
 * @param {string} [overrides.description]
 * @param {string} [overrides.categoryId]
 * @param {string} [overrides.categoryName] resolves the id by category name
 * @param {string} [overrides.priority]
 * @param {string} [overrides.requestId]
 * @returns {Promise<object>} populated ticket document
 */
async function createTicketAs(user, overrides = {}) {
  const {
    subject = DEFAULT_SUBJECT,
    description = DEFAULT_DESCRIPTION,
    categoryId,
    categoryName = 'General',
    priority,
    requestId,
  } = overrides;

  let resolvedCategoryId = categoryId;

  if (!resolvedCategoryId) {
    const category = await catalog.findCategoryByName(categoryName);
    if (!category) {
      throw new Error(`Category "${categoryName}" was not seeded.`);
    }
    resolvedCategoryId = category._id;
  }

  return tickets.create({
    user,
    subject,
    description,
    categoryId: resolvedCategoryId,
    priority,
    requestId,
  });
}

module.exports = {
  DEFAULT_SUBJECT,
  DEFAULT_DESCRIPTION,
  createTicketAs,
};
