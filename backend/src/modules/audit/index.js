/**
 * Audit module public interface (BE-01).
 *
 * Other modules may only import this file (ADD D-10). HTTP routes for audit
 * queries/export belong to BE-13 and will be added to this module then.
 */
const { record, query, streamForExport } = require('./audit.service');

module.exports = {
  record,
  query,
  streamForExport,
};
