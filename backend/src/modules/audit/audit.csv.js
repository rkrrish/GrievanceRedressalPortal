/**
 * Audit CSV export helpers (ADD D-21, BE-13).
 *
 * Rules:
 * - RFC-4180 quoting (quote when a cell contains `"`, `,`, CR or LF; double
 *   internal quotes).
 * - UTF-8 BOM at the start of the document.
 * - Formula-injection guard: cells starting with `= + - @ \t \r` get a `'`
 *   prefix so spreadsheet apps never evaluate them.
 * - Filename `audit-logs-<YYYYMMDD-HHmm>.csv|json` (UTC, matching API times).
 */

const EXPORT_COLUMNS = Object.freeze([
  'id',
  'createdAt',
  'action',
  'actorRole',
  'actorId',
  'actorName',
  'targetType',
  'targetId',
  'beforeState',
  'afterState',
  'metadata',
  'ipAddress',
]);

const FORMULA_PREFIXES = Object.freeze(['=', '+', '-', '@', '\t', '\r']);

function stringifyCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/**
 * Escape one CSV cell (formula guard first, then RFC-4180 quoting).
 *
 * @param {*} value
 * @returns {string}
 */
function escapeCsvCell(value) {
  let cell = stringifyCell(value);

  if (cell.length > 0 && FORMULA_PREFIXES.includes(cell[0])) {
    cell = `'${cell}`;
  }

  if (/[",\r\n]/.test(cell)) {
    cell = `"${cell.replace(/"/g, '""')}"`;
  }

  return cell;
}

function rowToCsv(row) {
  return EXPORT_COLUMNS.map((column) => escapeCsvCell(row[column])).join(',');
}

/**
 * Flatten an AuditLog DTO to the CSV column set.
 *
 * @param {object} log AuditLog DTO
 * @returns {object}
 */
function toCsvRow(log) {
  return {
    id: log.id,
    createdAt: log.createdAt,
    action: log.action,
    actorRole: log.actorRole,
    actorId: log.actor?.id ?? '',
    actorName: log.actor?.name ?? '',
    targetType: log.targetType,
    targetId: log.targetId,
    beforeState: log.beforeState,
    afterState: log.afterState,
    metadata: log.metadata,
    ipAddress: log.ipAddress,
  };
}

/**
 * Serialise AuditLog DTOs as a BOM-prefixed RFC-4180 CSV document.
 *
 * @param {object[]} logs
 * @returns {string}
 */
function toCsv(logs = []) {
  const lines = [EXPORT_COLUMNS.join(',')];
  for (const log of logs) {
    lines.push(rowToCsv(toCsvRow(log)));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

function pad(value) {
  return String(value).padStart(2, '0');
}

/**
 * D-21 filename stamp: `audit-logs-<YYYYMMDD-HHmm>.<format>` (UTC).
 *
 * @param {Date} [date]
 * @param {'csv'|'json'} [format]
 * @returns {string}
 */
function exportFilename(date = new Date(), format = 'csv') {
  const stamp =
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}`;
  return `audit-logs-${stamp}.${format}`;
}

module.exports = {
  EXPORT_COLUMNS,
  escapeCsvCell,
  exportFilename,
  toCsv,
};
