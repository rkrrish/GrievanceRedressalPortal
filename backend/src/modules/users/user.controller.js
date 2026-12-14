/**
 * Users HTTP controller (BE-03 profile, BE-04 admin management).
 * Thin: parse → service → response envelope. Auditing stays here so services
 * never receive `req` (ADD D-10).
 */
const audit = require('../audit');
const { ok, paginated, noContent } = require('../../shared/response');
const { NotFoundError } = require('../../shared/AppError');
const { toAuthUser, toAdminUser } = require('./user.dto');
const users = require('./user.service');

async function updateMe(req, res) {
  const before = req.user;
  const updated = await users.updateSelf(before.id, req.body);

  if (!updated) {
    throw new NotFoundError('The current user no longer exists.');
  }

  await audit.record({
    actor: updated,
    actorRole: updated.role,
    action: 'USER_UPDATED',
    targetType: 'USER',
    targetId: updated._id,
    before,
    after: updated,
    metadata: { self: true },
    req,
  });

  return ok(res, toAuthUser(updated));
}

async function listAdminUsers(req, res) {
  const { items, total, page, limit } = await users.listAdminUsers(req.query);
  return paginated(res, items.map(toAdminUser), { page, limit, total });
}

async function createAdminUser(req, res) {
  const created = await users.createAdminUser(req.body);

  await audit.record({
    actor: req.user,
    actorRole: req.user.role,
    action: 'USER_CREATED',
    targetType: 'USER',
    targetId: created._id,
    after: created,
    req,
  });

  return ok(res, toAdminUser(created), null, 201);
}

async function updateAdminUser(req, res) {
  const { user, before, action } = await users.updateAdminUser({
    userId: req.params.userId,
    actorId: req.user.id,
    fields: req.body,
  });

  if (action) {
    await audit.record({
      actor: req.user,
      actorRole: req.user.role,
      action,
      targetType: 'USER',
      targetId: user._id,
      before,
      after: user,
      req,
    });
  }

  return ok(res, toAdminUser(user));
}

async function resetAdminUserPassword(req, res) {
  const { user, before } = await users.resetAdminUserPassword({
    userId: req.params.userId,
    temporaryPassword: req.body.temporaryPassword,
  });

  await audit.record({
    actor: req.user,
    actorRole: req.user.role,
    action: 'USER_PASSWORD_RESET',
    targetType: 'USER',
    targetId: user._id,
    before,
    after: user,
    req,
  });

  return noContent(res);
}

module.exports = {
  updateMe,
  listAdminUsers,
  createAdminUser,
  updateAdminUser,
  resetAdminUserPassword,
};
