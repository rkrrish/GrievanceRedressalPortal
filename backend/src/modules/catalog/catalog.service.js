/**
 * Catalog service (BE-02). Model-level lookups and the idempotent upserts used
 * by `scripts/seedInit.js`. HTTP routes for the catalog belong to BE-05.
 */
const { Committee } = require('./committee.model');
const { Category } = require('./category.model');

function normalizeCode(code) {
  return String(code || '')
    .trim()
    .toUpperCase();
}

function findCommitteeByCode(code) {
  const normalized = normalizeCode(code);
  if (!normalized) return Promise.resolve(null);
  return Committee.findOne({ code: normalized }).exec();
}

function listCommittees(filter = {}) {
  return Committee.find(filter).sort({ name: 1, _id: 1 }).exec();
}

function findCategoryByName(name) {
  const normalized = String(name || '').trim();
  if (!normalized) return Promise.resolve(null);
  return Category.findOne({ name: normalized }).exec();
}

function listCategories(filter = {}) {
  return Category.find(filter).sort({ name: 1, _id: 1 }).exec();
}

/**
 * Create or update a committee keyed by its canonical D-03 code.
 *
 * @param {object} committee
 * @returns {Promise<object>}
 */
function upsertCommittee({ code, name, description, isActive = true }) {
  return Committee.findOneAndUpdate(
    { code: normalizeCode(code) },
    { $set: { code: normalizeCode(code), name, description, isActive } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  ).exec();
}

/**
 * Create or update a category keyed by its globally unique name.
 *
 * @param {object} category
 * @returns {Promise<object>}
 */
function upsertCategory({ name, description, committeeId, defaultPriority, isActive = true }) {
  return Category.findOneAndUpdate(
    { name },
    { $set: { name, description, committeeId, defaultPriority, isActive } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  ).exec();
}

module.exports = {
  findCommitteeByCode,
  listCommittees,
  findCategoryByName,
  listCategories,
  upsertCommittee,
  upsertCategory,
};
