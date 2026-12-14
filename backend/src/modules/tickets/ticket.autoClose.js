/**
 * Lazy auto-close (ADD D-14.4).
 *
 * Closes RESOLVED tickets whose reopen window has elapsed. Triggered by
 * list/detail/summary so no background worker is needed in the prototype.
 *
 * Constraints (ticket/AC): max 50 rows per call; CAS-safe; idempotent;
 * history actor SYSTEM (changedById null); audit action TICKET_AUTO_CLOSED.
 */
const env = require('../../config/env');
const { TICKET_STATUSES } = require('../../constants/ticketStatus');
const { Ticket } = require('./ticket.model');

const MAX_ROWS_PER_CALL = 50;
const AUTO_CLOSE_REASON = 'Auto-closed after reopen window';

function reopenDeadline(now = new Date()) {
  const windowDays = Number(env.REOPEN_WINDOW_DAYS);
  return new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);
}

/**
 * @param {object} [filter] caller-scope Mongo filter
 * @param {{now?: Date, requestId?: string}} [options]
 * @returns {Promise<number>} number of tickets auto-closed
 */
async function autoCloseExpired(filter = {}, options = {}) {
  // Lazy require to avoid a circular module load (fsm -> access -> model is
  // fine, but keep the boundary explicit).
  const { transitionSystem } = require('./ticket.fsm');

  const now = options.now || new Date();
  const candidates = await Ticket.find({
    ...filter,
    status: TICKET_STATUSES.RESOLVED,
    resolvedAt: { $ne: null, $lte: reopenDeadline(now) },
  })
    .sort({ resolvedAt: 1, _id: 1 })
    .limit(MAX_ROWS_PER_CALL)
    .exec();

  let closedCount = 0;

  for (const ticket of candidates) {
    try {
      await transitionSystem(ticket, TICKET_STATUSES.CLOSED, {
        reason: AUTO_CLOSE_REASON,
        requestId: options.requestId,
        now,
        auditAction: 'TICKET_AUTO_CLOSED',
      });
      closedCount += 1;
    } catch (error) {
      // Lost CAS race / already transitioned by someone else: idempotent no-op.
      if (error && error.code === 'TICKET_INVALID_TRANSITION') {
        continue;
      }
      throw error;
    }
  }

  return closedCount;
}

module.exports = {
  autoCloseExpired,
  MAX_ROWS_PER_CALL,
  AUTO_CLOSE_REASON,
};
