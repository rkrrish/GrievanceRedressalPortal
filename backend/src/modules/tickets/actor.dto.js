/**
 * Actor DTO helpers (ADD D.1/D-19, BE-07).
 *
 * Central renderer for `Actor` objects in ticket, message, history and
 * assignment responses. A `COMMITTEE_STUDENT` caller must never receive a user
 * id (D-19), so every actor in their responses is masked to
 * `{ name, designation, role }` via `maskActor`.
 */

const { ROLES } = require('../../constants/roles');

const SYSTEM_ROLE = 'SYSTEM';

/**
 * Mongoose document → plain object (idempotent for plain objects).
 *
 * @param {*} value
 * @returns {object|null}
 */
function toPlain(value) {
  if (value && typeof value.toObject === 'function') {
    return value.toObject();
  }
  return value || null;
}

/**
 * Read a string id from an ObjectId, a populated document or a string.
 *
 * @param {*} value
 * @returns {string|null}
 */
function asId(value) {
  if (value == null) return null;
  if (typeof value === 'object') return String(value._id ?? value.id);
  return String(value);
}

function isSystemActor(raw) {
  return Boolean(raw) && raw.role === SYSTEM_ROLE;
}

/**
 * Masked actor shape (D-19): no id, no contact details.
 *
 * @param {object|null} user populated user document or plain object
 * @returns {{name: string, designation?: string, role: string}|null}
 */
function maskActor(user) {
  const raw = toPlain(user);
  if (!raw || typeof raw !== 'object' || !raw.name) return null;

  if (isSystemActor(raw)) {
    return { name: raw.name || 'System', role: SYSTEM_ROLE };
  }

  return {
    name: raw.name,
    designation: raw.designation,
    role: raw.role,
  };
}

/**
 * Map a user document to the ADD D.1 `Actor` DTO.
 *
 * @param {object|null} user populated user document or plain object
 * @param {{viewerRole?: string}} [options] `COMMITTEE_STUDENT` viewers get the masked shape
 * @returns {{id?: string, name: string, designation?: string, role: string}|null}
 */
function toActor(user, { viewerRole } = {}) {
  const raw = toPlain(user);
  if (!raw || typeof raw !== 'object' || !raw.name) return null;

  if (isSystemActor(raw)) {
    return { name: raw.name || 'System', role: SYSTEM_ROLE };
  }

  if (viewerRole === ROLES.COMMITTEE_STUDENT) {
    return maskActor(raw);
  }

  return {
    id: asId(raw),
    name: raw.name,
    designation: raw.designation,
    role: raw.role,
  };
}

module.exports = {
  asId,
  toPlain,
  isSystemActor,
  maskActor,
  toActor,
};
