/**
 * Reporting HTTP controller (BE-13). Thin: service → response envelope.
 */
const { ok } = require('../../shared/response');
const reporting = require('./reporting.service');

async function getAdminStats(_req, res) {
  const stats = await reporting.getAdminStats();
  return ok(res, stats);
}

module.exports = {
  getAdminStats,
};
