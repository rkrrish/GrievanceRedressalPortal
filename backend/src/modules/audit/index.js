/**
 * Audit module public interface (BE-01/BE-13).
 *
 * Other modules may only import this file (ADD D-10). `adminRouter` owns
 * `/admin/audit-logs` and `/admin/audit-logs/export`; it is mounted at `/admin`
 * by routes/v1.
 */
const { record, query, streamForExport, exportLogs } = require('./audit.service');
const { adminRouter } = require('./audit.routes');

module.exports = {
  record,
  query,
  streamForExport,
  exportLogs,
  adminRouter,
};
