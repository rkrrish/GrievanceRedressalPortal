/**
 * Catalog module public interface (BE-02).
 *
 * Other modules import only this file (ADD D-10). Routers and ticket-facing
 * resolution helpers are added by BE-05.
 */
const { COMMITTEE_CODES } = require('./committee.model');
const {
  findCommitteeByCode,
  listCommittees,
  findCategoryByName,
  listCategories,
  upsertCommittee,
  upsertCategory,
} = require('./catalog.service');

module.exports = {
  COMMITTEE_CODES,
  findCommitteeByCode,
  listCommittees,
  findCategoryByName,
  listCategories,
  upsertCommittee,
  upsertCategory,
};
