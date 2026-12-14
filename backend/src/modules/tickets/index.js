/**
 * Tickets module public interface (BE-06).
 *
 * Other modules import only this file (ADD D-10). `router` owns `/tickets…`;
 * `autoCloseExpired` is the documented D-14.4 hook (a no-op until BE-08) and
 * `loadTicketForUser` is the shared read gate for conversations/reporting.
 */
const { create, list, getById, summary } = require('./ticket.service');
const { autoCloseExpired } = require('./ticket.autoClose');
const { loadTicketForUser } = require('./ticket.access');
const { toActor, toComplainant, toTicketListItem, toTicketDetail } = require('./ticket.dto');
const { router } = require('./ticket.routes');

module.exports = {
  create,
  list,
  getById,
  summary,
  autoCloseExpired,
  loadTicketForUser,
  toActor,
  toComplainant,
  toTicketListItem,
  toTicketDetail,
  router,
};
