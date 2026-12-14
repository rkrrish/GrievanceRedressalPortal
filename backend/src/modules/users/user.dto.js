/**
 * Identity response DTOs (BE-03, ADD D.1).
 *
 * `AuthUser` is the only shape returned by login/me/profile endpoints. It never
 * includes `passwordHash`, `tokenVersion`, `isActive` or `createdAt`.
 */

function isoTimestamp(value) {
  if (!value) return null;
  return new Date(value).toISOString();
}

/**
 * Map a user document to the ADD D.1 `AuthUser` DTO.
 *
 * @param {object} user Mongoose document or plain object
 * @returns {object|null}
 */
function toAuthUser(user) {
  if (!user) return null;
  const raw = typeof user.toObject === 'function' ? user.toObject() : user;

  return {
    id: String(raw._id ?? raw.id),
    name: raw.name,
    email: raw.email,
    role: raw.role,
    designation: raw.designation,
    department: raw.department ?? null,
    institutionalId: raw.institutionalId ?? null,
    phone: raw.phone ?? null,
    committeeIds: (raw.committeeIds || []).map((committeeId) => String(committeeId)),
    mustChangePassword: Boolean(raw.mustChangePassword),
    lastLoginAt: isoTimestamp(raw.lastLoginAt),
  };
}

/**
 * Map a user document to the ADD D.1 `CommitteeMember` DTO (Actor-with-id).
 *
 * Used by the committee-members endpoint for the assignment dropdown; email and
 * every other personal field are deliberately omitted.
 *
 * @param {object} user Mongoose document or plain object
 * @returns {{id: string, name: string, designation: string, role: string}|null}
 */
function toCommitteeMember(user) {
  if (!user) return null;
  const raw = typeof user.toObject === 'function' ? user.toObject() : user;

  return {
    id: String(raw._id ?? raw.id),
    name: raw.name,
    designation: raw.designation,
    role: raw.role,
  };
}

module.exports = {
  toAuthUser,
  toCommitteeMember,
};
