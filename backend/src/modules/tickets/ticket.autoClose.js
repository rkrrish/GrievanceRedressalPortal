/**
 * Lazy auto-close hook (ADD D-14.4).
 *
 * BE-06 ships the documented no-op stub; BE-08 replaces the body with the
 * `RESOLVED → CLOSED` system transition. List/detail/summary always call it so
 * enabling the real logic later needs no call-site changes.
 *
 * @param {object} [_filter] caller-scope Mongo filter (max 50 rows per call)
 * @returns {Promise<number>} number of auto-closed tickets (always 0 for now)
 */
async function autoCloseExpired(_filter = {}) {
  return 0;
}

module.exports = {
  autoCloseExpired,
};
