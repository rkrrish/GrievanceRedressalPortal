/**
 * Users HTTP controller (BE-03). Thin: parse → service → response envelope.
 */
const audit = require('../audit');
const { ok } = require('../../shared/response');
const { NotFoundError } = require('../../shared/AppError');
const { toAuthUser } = require('./user.dto');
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

module.exports = {
  updateMe,
};
