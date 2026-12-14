/**
 * Catalog service (BE-02/BE-05). Model-level lookups, the idempotent upserts
 * used by `scripts/seedInit.js`, and the category/committee use cases behind
 * the catalog HTTP routes.
 *
 * Services never touch req/res; errors are thrown as AppError instances.
 */
const { AppError, ForbiddenError, NotFoundError, ValidationError } = require('../../shared/AppError');
const { ROLES } = require('../../constants/roles');
const users = require('../users');
const { Committee } = require('./committee.model');
const { Category } = require('./category.model');
const { toCommitteeRef } = require('./catalog.dto');

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function isValidObjectId(value) {
  return value != null && OBJECT_ID_PATTERN.test(String(value));
}

function hasOwn(target, key) {
  return Object.prototype.hasOwnProperty.call(target, key);
}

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

/**
 * Find one committee by id, tolerating malformed ids (returns null).
 *
 * @param {string|import('mongoose').Types.ObjectId} id
 * @returns {Promise<object|null>}
 */
function findCommitteeById(id) {
  if (!isValidObjectId(id)) return Promise.resolve(null);
  return Committee.findById(id).exec();
}

/**
 * Find one category by id, tolerating malformed ids (returns null).
 *
 * @param {string|import('mongoose').Types.ObjectId} id
 * @returns {Promise<object|null>}
 */
function findCategoryById(id) {
  if (!isValidObjectId(id)) return Promise.resolve(null);
  return Category.findById(id).exec();
}

/**
 * Paginated committee list (ADD D-25: newest-first by default).
 *
 * @param {{skip?: number, limit?: number}} [pagination]
 * @returns {Promise<{items: object[], total: number}>}
 */
async function queryCommittees({ skip = 0, limit = 20 } = {}) {
  const [items, total] = await Promise.all([
    Committee.find({}).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Committee.countDocuments({}),
  ]);

  return { items, total };
}

/**
 * Paginated category list with the governing committee populated.
 *
 * `includeInactive` is only ever true for ADMIN callers (decided in the
 * controller); everyone else always sees active categories (ADD D.2/G-05).
 *
 * @param {{includeInactive?: boolean, skip?: number, limit?: number}} [options]
 * @returns {Promise<{items: object[], total: number}>}
 */
async function queryCategories({ includeInactive = false, skip = 0, limit = 20 } = {}) {
  const filter = includeInactive ? {} : { isActive: true };

  const [items, total] = await Promise.all([
    Category.find(filter)
      .populate('committeeId')
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Category.countDocuments(filter),
  ]);

  return { items, total };
}

/**
 * Create a category mapped to an existing committee (ADMIN only, route-level).
 *
 * @param {{name: string, description?: string|null, committeeId: string, defaultPriority?: string}} input
 * @returns {Promise<{category: object, committee: object}>}
 */
async function createCategory({ name, description = null, committeeId, defaultPriority } = {}) {
  const committee = await findCommitteeById(committeeId);

  if (!committee) {
    throw new ValidationError('Unknown committee.', [
      { field: 'committeeId', message: 'The selected committee does not exist.' },
    ]);
  }

  const existing = await findCategoryByName(name);
  if (existing) {
    throw new AppError('CATEGORY_DUPLICATE');
  }

  const payload = {
    name,
    description: description ?? null,
    committeeId: committee._id,
  };
  if (defaultPriority !== undefined) {
    payload.defaultPriority = defaultPriority;
  }

  const category = await Category.create(payload);
  return { category, committee };
}

/**
 * Update a category's editable fields (ADMIN only, route-level).
 *
 * Only the category document is written: existing tickets keep their own
 * `categoryId` snapshot, so deactivating a category never cascades.
 *
 * @param {string} categoryId
 * @param {{name?: string, description?: string|null, defaultPriority?: string, isActive?: boolean}} patch
 * @returns {Promise<{before: object, after: object, committee: object|null}>}
 */
async function updateCategory(categoryId, patch = {}) {
  const category = await findCategoryById(categoryId);

  if (!category) {
    throw new NotFoundError('Category not found.');
  }

  const before = category.toObject();

  if (hasOwn(patch, 'name') && patch.name !== category.name) {
    const duplicate = await Category.findOne({
      name: patch.name,
      _id: { $ne: category._id },
    }).exec();
    if (duplicate) {
      throw new AppError('CATEGORY_DUPLICATE');
    }
  }

  for (const field of ['name', 'description', 'defaultPriority', 'isActive']) {
    if (hasOwn(patch, field)) {
      category[field] = patch[field];
    }
  }

  await category.save();

  const committee = await Committee.findById(category.committeeId).exec();
  return { before, after: category, committee };
}

/**
 * Resolve a category (and its committee) for ticket creation (BE-05 contract).
 *
 * @param {string|import('mongoose').Types.ObjectId} categoryId
 * @returns {Promise<{category: object, committee: object}>}
 * @throws {NotFoundError} RESOURCE_NOT_FOUND when the category does not exist
 * @throws {AppError} CATEGORY_INACTIVE when the category is inactive
 */
async function resolveCategoryForTicket(categoryId) {
  const category = await findCategoryById(categoryId);

  if (!category) {
    throw new NotFoundError('Category not found.');
  }

  if (!category.isActive) {
    throw new AppError('CATEGORY_INACTIVE');
  }

  const committee = await Committee.findById(category.committeeId).exec();
  if (!committee) {
    throw new NotFoundError('The category is not linked to an existing committee.');
  }

  return { category, committee };
}

/**
 * Map committee ids to their compact `{id, code, name}` references.
 *
 * Malformed/unknown ids are skipped so DTO builders can pass user input safely.
 *
 * @param {Array<string|import('mongoose').Types.ObjectId>} ids
 * @returns {Promise<Map<string, {id: string, code: string, name: string}>>}
 */
async function getCommitteeRefs(ids = []) {
  const input = Array.isArray(ids) ? ids : [ids];
  const unique = [...new Set(input.filter(Boolean).map(String).filter(isValidObjectId))];
  const refs = new Map();

  if (unique.length === 0) return refs;

  const committees = await Committee.find({ _id: { $in: unique } })
    .select('code name')
    .lean();

  for (const committee of committees) {
    refs.set(String(committee._id), toCommitteeRef(committee));
  }

  return refs;
}

/**
 * List one committee's assignable members after enforcing committee scope.
 *
 * ADMIN may read any committee; COMMITTEE_FACULTY only their own committee(s).
 * Every other role is rejected by the route's `requireRole`.
 *
 * @param {string} committeeId
 * @param {object} actor fresh request user
 * @returns {Promise<Array<{id: string, name: string, designation: string, role: string}>>}
 */
async function listCommitteeMembersForActor(committeeId, actor) {
  if (actor.role === ROLES.COMMITTEE_FACULTY) {
    const ownsCommittee = (actor.committeeIds || []).some(
      (id) => String(id) === String(committeeId)
    );
    if (!ownsCommittee) {
      throw new ForbiddenError('RBAC_FORBIDDEN');
    }
  }

  const committee = await findCommitteeById(committeeId);
  if (!committee) {
    throw new NotFoundError('Committee not found.');
  }

  return users.listCommitteeMembers(committee._id);
}

module.exports = {
  findCommitteeByCode,
  listCommittees,
  findCategoryByName,
  listCategories,
  upsertCommittee,
  upsertCategory,
  findCommitteeById,
  findCategoryById,
  queryCommittees,
  queryCategories,
  createCategory,
  updateCategory,
  resolveCategoryForTicket,
  getCommitteeRefs,
  listCommitteeMembersForActor,
};
