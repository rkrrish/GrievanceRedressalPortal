/**
 * Audit HTTP controller (BE-13).
 *
 * Thin: validated query → service → response. The export endpoint streams a
 * file body instead of the JSON envelope (D-21); it is the only non-envelope
 * response and is deliberately never audited (AC-6).
 */
const { parsePagination } = require('../../shared/pagination');
const { paginated } = require('../../shared/response');
const audit = require('./audit.service');
const { toAuditLog } = require('./audit.dto');

const FILTER_KEYS = Object.freeze(['action', 'actorId', 'targetType', 'from', 'to']);

function pickFilters(query = {}) {
  const filters = {};
  for (const key of FILTER_KEYS) {
    if (query[key] !== undefined) filters[key] = query[key];
  }
  return filters;
}

async function listAuditLogs(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await audit.query(
    pickFilters(req.query),
    { page, limit, skip },
    { populateActor: true }
  );

  return paginated(res, items.map(toAuditLog), { page, limit, total });
}

async function exportAuditLogs(req, res) {
  const { body, filename, contentType, truncated } = await audit.exportLogs(
    pickFilters(req.query),
    { format: req.query.format }
  );

  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  if (truncated) {
    res.setHeader('X-Export-Truncated', 'true');
  }

  return res.status(200).send(body);
}

module.exports = {
  exportAuditLogs,
  listAuditLogs,
};
