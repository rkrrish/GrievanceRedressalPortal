/**
 * Catalog module public interface (BE-02/BE-05).
 *
 * Other modules import only this file (ADD D-10). The router owns
 * `/committees` and `/categories`; ticket code uses
 * `resolveCategoryForTicket` and `getCommitteeRefs`.
 */
const { COMMITTEE_CODES } = require('./committee.model');
const {
  findCommitteeByCode,
  listCommittees,
  findCategoryByName,
  listCategories,
  upsertCommittee,
  upsertCategory,
  resolveCategoryForTicket,
  getCommitteeRefs,
} = require('./catalog.service');
const { router } = require('./catalog.routes');

module.exports = {
  COMMITTEE_CODES,
  findCommitteeByCode,
  listCommittees,
  findCategoryByName,
  listCategories,
  upsertCommittee,
  upsertCategory,
  resolveCategoryForTicket,
  getCommitteeRefs,
  router,
};
