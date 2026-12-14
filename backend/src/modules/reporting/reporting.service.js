/**
 * Reporting service (BE-13).
 *
 * Aggregates the ADMIN `AdminStats` DTO (ADD D.1) from the public count
 * functions of the tickets/users modules plus the catalog committee list.
 * Services never touch req/res (D-10).
 */
const catalog = require('../catalog');
const tickets = require('../tickets');
const users = require('../users');

/**
 * Build the D.1 `AdminStats` payload.
 *
 * `byStatus`/`byPriority` are zero-filled by the tickets module and
 * `users.byRole` by the users module; `byCommittee` is zero-filled here over
 * every seeded committee so the admin overview always renders all four rows.
 *
 * @returns {Promise<{tickets: object, users: object}>}
 */
async function getAdminStats() {
  const [ticketCounts, userCounts, committees] = await Promise.all([
    tickets.countsForStats(),
    users.countsForStats(),
    catalog.listCommittees(),
  ]);

  const committeeCounts = new Map(
    (ticketCounts.byCommittee || []).map((row) => [String(row.committeeId), row.count])
  );

  return {
    tickets: {
      total: ticketCounts.total,
      byStatus: ticketCounts.byStatus,
      byPriority: ticketCounts.byPriority,
      byCommittee: committees.map((committee) => ({
        committeeId: String(committee._id),
        code: committee.code,
        name: committee.name,
        count: committeeCounts.get(String(committee._id)) || 0,
      })),
    },
    users: userCounts,
  };
}

module.exports = {
  getAdminStats,
};
