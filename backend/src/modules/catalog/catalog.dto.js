/**
 * Catalog response DTOs (ADD D.1).
 *
 * `Committee` and `Category` are the only shapes the catalog endpoints return.
 * Internal Mongoose fields (`_id`, `__v`, timestamps) never leak.
 */

function toPlain(value) {
  if (value && typeof value.toObject === 'function') {
    return value.toObject();
  }
  return value || {};
}

function asId(value) {
  if (value == null) return null;
  if (typeof value === 'object' && value._id != null) return String(value._id);
  return String(value);
}

/**
 * Compact committee reference used inside `Category` and ticket DTOs.
 *
 * @param {object} committee Mongoose document or plain object
 * @returns {{id: string, code: string, name: string}|null}
 */
function toCommitteeRef(committee) {
  if (!committee) return null;
  const raw = toPlain(committee);

  if (raw._id == null && raw.id == null) return null;

  return {
    id: String(raw._id ?? raw.id),
    code: raw.code,
    name: raw.name,
  };
}

/**
 * Map a committee document to the ADD D.1 `Committee` DTO.
 *
 * @param {object} committee
 * @returns {object|null}
 */
function toCommittee(committee) {
  if (!committee) return null;
  const raw = toPlain(committee);

  return {
    id: String(raw._id ?? raw.id),
    code: raw.code,
    name: raw.name,
    description: raw.description ?? null,
    isActive: Boolean(raw.isActive),
  };
}

/**
 * Map a category document to the ADD D.1 `Category` DTO.
 *
 * `committeeId` is always a string id; `committee` is included whenever the
 * governing committee is known (populated document or explicit override).
 *
 * @param {object} category
 * @param {object|null} [committeeOverride]
 * @returns {object|null}
 */
function toCategory(category, committeeOverride = undefined) {
  if (!category) return null;
  const raw = toPlain(category);

  const embedded =
    raw.committeeId && typeof raw.committeeId === 'object' ? raw.committeeId : null;
  const committee =
    committeeOverride !== undefined ? committeeOverride : toCommitteeRef(embedded);

  const dto = {
    id: String(raw._id ?? raw.id),
    name: raw.name,
    description: raw.description ?? null,
    committeeId: committee ? committee.id : asId(raw.committeeId),
    defaultPriority: raw.defaultPriority,
    isActive: Boolean(raw.isActive),
  };

  if (committee) {
    dto.committee = committee;
  }

  return dto;
}

module.exports = {
  toCommittee,
  toCommitteeRef,
  toCategory,
};
