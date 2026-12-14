/**
 * Tickets module public interface (BE-06/BE-07).
 *
 * Other modules import only this file (ADD D-10). `router` owns `/tickets…`;
 * `autoCloseExpired` is the documented D-14.4 hook (a no-op until BE-08) and
 * `loadTicketForUser` is the shared read gate for conversations/reporting.
 * `toActor`/`maskActor` are the central D-19 actor renderers other modules
 * (messages/history) reuse.
 */
const {
  assign,
  countsForStats,
  create,
  list,
  getById,
  summary,
  setPriority,
  transition,
  getHistory,
  getPolicy,
} = require('./ticket.service');
const { autoCloseExpired } = require('./ticket.autoClose');
const { loadTicketForUser } = require('./ticket.access');
const { maskActor, toActor } = require('./actor.dto');
const policy = require('./ticket.policy');
const {
  toAdminTicketListItem,
  toAssignmentHistoryEntry,
  toComplainant,
  toHistoryEntry,
  toTicketListItem,
  toTicketDetail,
  toStatusHistoryEntry,
} = require('./ticket.dto');
const { router } = require('./ticket.routes');

module.exports = {
  assign,
  countsForStats,
  create,
  list,
  getById,
  summary,
  setPriority,
  transition,
  getHistory,
  getPolicy,
  autoCloseExpired,
  loadTicketForUser,
  maskActor,
  toActor,
  policy,
  toAdminTicketListItem,
  toAssignmentHistoryEntry,
  toComplainant,
  toHistoryEntry,
  toTicketListItem,
  toTicketDetail,
  toStatusHistoryEntry,
  router,
};
