/**
 * Audit service (BE-01).
 *
 * `record()` is the single write path used by every module. It validates the
 * action/target types, normalises the actor (null actor => SYSTEM) and
 * redacts before/after state to the D-18 per-target whitelist.
 */
const { AppError } = require('../../shared/AppError');
const logger = require('../../shared/logger');
const { AUDIT_ACTIONS, AUDIT_ACTION_VALUES } = require('../../constants/auditActions');
const { AuditLog, AUDIT_TARGET_TYPES, AUDIT_ACTOR_ROLES } = require('./audit.model');
const { toAuditLog } = require('./audit.dto');
const { exportFilename, toCsv } = require('./audit.csv');

const MAX_QUERY_LIMIT = 50;
const DEFAULT_QUERY_LIMIT = 20;
const DEFAULT_EXPORT_CAP = 10000;
const MAX_EXPORT_CAP = 10000;

// ADD D-18: beforeState/afterState may only contain these scalar fields.
const STATE_WHITELISTS = Object.freeze({
  TICKET: Object.freeze(['status', 'priority', 'currentAssigneeId', 'categoryId', 'committeeId']),
  USER: Object.freeze(['role', 'designation', 'committeeIds', 'isActive']),
  CATEGORY: Object.freeze(['name', 'committeeId', 'defaultPriority', 'isActive']),
  COMMITTEE: Object.freeze([]),
  ATTACHMENT: Object.freeze([]),
  AUTH: Object.freeze([]),
});

function developerError(message) {
  return new AppError(500, 'INTERNAL_SERVER_ERROR', message);
}

function assertKnownAction(action) {
  if (!AUDIT_ACTION_VALUES.includes(action)) {
    throw developerError(`Unknown audit action "${action}". Use constants/auditActions.`);
  }
}

function assertKnownTargetType(targetType) {
  if (!AUDIT_TARGET_TYPES.includes(targetType)) {
    throw developerError(
      `Unknown audit targetType "${targetType}". Expected one of: ${AUDIT_TARGET_TYPES.join(', ')}.`
    );
  }
}

function toPlainObject(value) {
  if (value && typeof value.toObject === 'function') {
    return value.toObject();
  }
  return value;
}

function redactState(targetType, value) {
  if (value == null) return null;

  const source = toPlainObject(value);
  if (typeof source !== 'object' || Array.isArray(source)) return null;

  const whitelist = STATE_WHITELISTS[targetType] || [];
  const filtered = {};

  for (const field of whitelist) {
    if (Object.prototype.hasOwnProperty.call(source, field) && source[field] !== undefined) {
      filtered[field] = source[field];
    }
  }

  return Object.keys(filtered).length > 0 ? filtered : null;
}

function resolveActor(actor, actorRole) {
  const rawActorId = actor && typeof actor === 'object' ? (actor.id ?? actor._id ?? null) : null;
  const actorId = rawActorId === '' || rawActorId == null ? null : rawActorId;

  // D-06/AC-5: a null actor is always the SYSTEM actor.
  if (actorId == null) {
    return { actorId: null, actorRole: 'SYSTEM' };
  }

  const role = actorRole || (actor && actor.role);

  if (!role) {
    throw developerError('audit.record: actorRole is required when an actor is supplied.');
  }
  if (!AUDIT_ACTOR_ROLES.includes(role)) {
    throw developerError(`Unknown audit actorRole "${role}".`);
  }

  return { actorId, actorRole: role };
}

function requestDetails(req) {
  if (!req) return { ipAddress: null, userAgent: null };

  const userAgent =
    typeof req.get === 'function' ? req.get('user-agent') : req.headers?.['user-agent'];

  return {
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: userAgent || null,
  };
}

/**
 * Persist one audit entry.
 *
 * @param {object} entry
 * @param {object|null} [entry.actor] user object or null
 * @param {string} [entry.actorRole] required when actor is non-null
 * @param {string} entry.action one of AUDIT_ACTIONS
 * @param {string} entry.targetType USER|TICKET|COMMITTEE|CATEGORY|ATTACHMENT|AUTH
 * @param {object|string|null} [entry.targetId]
 * @param {object|null} [entry.before]
 * @param {object|null} [entry.after]
 * @param {object|null} [entry.metadata]
 * @param {object} [entry.req] Express request (for ip/user-agent)
 * @returns {Promise<void>}
 */
async function record(entry = {}) {
  const {
    actor = null,
    actorRole,
    action,
    targetType,
    targetId = null,
    before = null,
    after = null,
    metadata = null,
    req = null,
  } = entry;

  assertKnownAction(action);
  assertKnownTargetType(targetType);

  const actorInfo = resolveActor(actor, actorRole);
  const requestInfo = requestDetails(req);

  const document = {
    actorId: actorInfo.actorId,
    actorRole: actorInfo.actorRole,
    action,
    targetType,
    targetId: targetId ?? null,
    beforeState: redactState(targetType, before),
    afterState: redactState(targetType, after),
    metadata,
    ipAddress: requestInfo.ipAddress,
    userAgent: requestInfo.userAgent,
  };

  try {
    await AuditLog.create(document);
  } catch (error) {
    // D-18: failed-login auditing is best effort so it cannot block login.
    if (action === AUDIT_ACTIONS.AUTH_LOGIN_FAILED) {
      logger.warn('Audit write failed for AUTH_LOGIN_FAILED (best effort).', {
        error,
        targetType,
      });
      return;
    }
    throw error;
  }
}

function asArray(value) {
  if (value == null) return undefined;
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.includes(',')) {
    return value
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return value;
}

function buildFilter(filters = {}) {
  const query = {};

  if (filters.actorId !== undefined) query.actorId = filters.actorId;
  if (filters.actorRole) query.actorRole = filters.actorRole;
  if (filters.targetType) query.targetType = filters.targetType;
  if (filters.targetId !== undefined) query.targetId = filters.targetId;

  const actions = asArray(filters.action);
  if (actions !== undefined) {
    query.action = Array.isArray(actions) ? { $in: actions } : actions;
  }

  const from = filters.from ?? filters.createdFrom ?? filters.startDate;
  const to = filters.to ?? filters.createdTo ?? filters.endDate;

  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = new Date(from);
    if (to) query.createdAt.$lte = new Date(to);
  }

  return query;
}

function normalisePagination(pagination = {}) {
  const parsedPage = Number(pagination.page);
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const parsedLimit = Number(pagination.limit);
  const limit =
    Number.isInteger(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, MAX_QUERY_LIMIT)
      : DEFAULT_QUERY_LIMIT;

  const parsedSkip = Number(pagination.skip);
  const skip = Number.isInteger(parsedSkip) && parsedSkip >= 0 ? parsedSkip : (page - 1) * limit;

  return { page, limit, skip };
}

/**
 * Paginated audit lookup for the admin UI (BE-13).
 *
 * `populateActor` resolves `actorId` to `{_id, name, role}` via the User model
 * registered by the users module (the audit module intentionally has no code
 * dependency on it, D-10). The DTO mapper renders the D.1 `actor` block.
 *
 * @param {object} filters action (string|string[]), actorId, actorRole,
 *   targetType, targetId, from, to
 * @param {object} pagination { page, limit, skip }
 * @param {{populateActor?: boolean}} [options]
 * @returns {Promise<{items: object[], total: number}>}
 */
async function query(filters = {}, pagination = {}, { populateActor = false } = {}) {
  const { limit, skip } = normalisePagination(pagination);
  const filter = buildFilter(filters);

  const findQuery = AuditLog.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit);

  if (populateActor) {
    findQuery.populate({ path: 'actorId', select: 'name role' });
  }

  const [items, total] = await Promise.all([findQuery.lean(), AuditLog.countDocuments(filter)]);

  return { items, total };
}

/**
 * Async iterator used by BE-13's CSV/JSON export. The ADD D-21 hard cap is
 * 10,000 rows regardless of the requested cap.
 *
 * @param {object} filters same filters as query()
 * @param {number} [cap]
 * @param {{populateActor?: boolean}} [options]
 * @returns {AsyncGenerator<object>}
 */
async function* streamForExport(filters = {}, cap = DEFAULT_EXPORT_CAP, { populateActor = false } = {}) {
  const requested = Number(cap);
  const limit =
    Number.isFinite(requested) && requested > 0
      ? Math.min(Math.floor(requested), MAX_EXPORT_CAP)
      : DEFAULT_EXPORT_CAP;

  const exportQuery = AuditLog.find(buildFilter(filters))
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit);

  if (populateActor) {
    exportQuery.populate({ path: 'actorId', select: 'name role' });
  }

  const cursor = exportQuery.lean().cursor();

  for await (const document of cursor) {
    yield document;
  }
}

const EXPORT_CONTENT_TYPES = Object.freeze({
  csv: 'text/csv; charset=utf-8',
  json: 'application/json; charset=utf-8',
});

/**
 * Build one audit export (BE-13, D-21).
 *
 * The same filters as the list apply, the hard cap is 10,000 rows and
 * `truncated` reports whether the filter matched more. Exporting is a pure
 * read: it never writes an audit row (AC-6).
 *
 * @param {object} filters
 * @param {{format?: 'csv'|'json', cap?: number, now?: Date}} [options]
 * @returns {Promise<{body: string, filename: string, contentType: string,
 *   truncated: boolean, rowCount: number}>}
 */
async function exportLogs(filters = {}, { format = 'csv', cap = DEFAULT_EXPORT_CAP, now = new Date() } = {}) {
  const total = await AuditLog.countDocuments(buildFilter(filters));
  const rows = [];

  for await (const document of streamForExport(filters, cap, { populateActor: true })) {
    rows.push(toAuditLog(document));
  }

  const body = format === 'json' ? JSON.stringify(rows, null, 2) : toCsv(rows);

  return {
    body,
    filename: exportFilename(now, format),
    contentType: EXPORT_CONTENT_TYPES[format] || EXPORT_CONTENT_TYPES.csv,
    truncated: total > rows.length,
    rowCount: rows.length,
  };
}

module.exports = {
  record,
  query,
  streamForExport,
  exportLogs,
  STATE_WHITELISTS,
};
