/**
 * Audit response DTOs (ADD D.1 `AuditLog`, BE-13).
 *
 * `actor` is populated by the service (`actorId` → User name/role); a plain id
 * is still rendered defensively so the DTO never leaks Mongoose internals.
 */

function isoTimestamp(value) {
  if (!value) return null;
  return new Date(value).toISOString();
}

function asId(value) {
  if (value == null) return null;
  if (typeof value === 'object' && value._id != null) return String(value._id);
  return String(value);
}

/**
 * Map a populated (or raw) actor reference to the D.1 `Actor` shape.
 *
 * @param {object|string|null} actorId populated user document/plain object or id
 * @param {string} [fallbackRole] the audit row's stored actorRole
 * @returns {{id: string, name: string|null, role: string}|null}
 */
function toAuditActor(actorId, fallbackRole) {
  if (actorId == null) return null;

  if (typeof actorId === 'object') {
    return {
      id: asId(actorId),
      name: actorId.name ?? null,
      role: actorId.role ?? fallbackRole ?? null,
    };
  }

  return { id: String(actorId), name: null, role: fallbackRole ?? null };
}

/**
 * Map an AuditLog document to the ADD D.1 `AuditLog` DTO.
 *
 * @param {object} document Mongoose document or lean object
 * @returns {object|null}
 */
function toAuditLog(document) {
  if (!document) return null;
  const raw = typeof document.toObject === 'function' ? document.toObject() : document;

  return {
    id: String(raw._id ?? raw.id),
    actor: toAuditActor(raw.actorId, raw.actorRole),
    actorRole: raw.actorRole,
    action: raw.action,
    targetType: raw.targetType,
    targetId: asId(raw.targetId),
    beforeState: raw.beforeState ?? null,
    afterState: raw.afterState ?? null,
    metadata: raw.metadata ?? null,
    ipAddress: raw.ipAddress ?? null,
    createdAt: isoTimestamp(raw.createdAt),
  };
}

module.exports = {
  toAuditActor,
  toAuditLog,
};
