/**
 * Catalog HTTP controller (BE-05). Thin: parse → service → response envelope.
 *
 * No controller writes an error response; failures are AppError instances
 * serialized by the central error middleware.
 */
const audit = require('../audit');
const { parsePagination } = require('../../shared/pagination');
const { ok, paginated } = require('../../shared/response');
const { ROLES } = require('../../constants/roles');
const catalog = require('./catalog.service');
const { toCategory, toCommittee, toCommitteeRef } = require('./catalog.dto');

async function listCommittees(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await catalog.queryCommittees({ skip, limit });

  return paginated(res, items.map(toCommittee), { page, limit, total });
}

async function listCategories(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  // D.2/G-05: includeInactive is honoured for ADMIN only; everyone else sees
  // active categories regardless of the query string.
  const includeInactive = req.query.includeInactive === 'true' && req.user.role === ROLES.ADMIN;

  const { items, total } = await catalog.queryCategories({ includeInactive, skip, limit });

  return paginated(res, items.map((category) => toCategory(category)), { page, limit, total });
}

async function createCategory(req, res) {
  const { category, committee } = await catalog.createCategory(req.body);

  // D-18: the audit module redacts to the CATEGORY whitelist.
  await audit.record({
    actor: req.user,
    actorRole: req.user.role,
    action: 'CATEGORY_CREATED',
    targetType: 'CATEGORY',
    targetId: category._id,
    after: category,
    req,
  });

  return ok(res, toCategory(category, toCommitteeRef(committee)), undefined, 201);
}

async function updateCategory(req, res) {
  const { before, after, committee } = await catalog.updateCategory(
    req.params.categoryId,
    req.body
  );

  await audit.record({
    actor: req.user,
    actorRole: req.user.role,
    action: 'CATEGORY_UPDATED',
    targetType: 'CATEGORY',
    targetId: after._id,
    before,
    after,
    req,
  });

  return ok(res, toCategory(after, committee ? toCommitteeRef(committee) : undefined));
}

async function listCommitteeMembers(req, res) {
  const members = await catalog.listCommitteeMembersForActor(
    req.params.committeeId,
    req.user
  );

  return ok(res, members);
}

module.exports = {
  listCommittees,
  listCategories,
  createCategory,
  updateCategory,
  listCommitteeMembers,
};
