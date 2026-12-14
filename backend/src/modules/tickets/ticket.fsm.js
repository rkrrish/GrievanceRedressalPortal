/**
 * Ticket FSM transition executor (ADD D-09/D-14, spec 03 §3.4).
 *
 * The ONLY path that mutates ticket status. It validates via ticket.policy.js,
 * applies a compare-and-set update (expected current status in the filter),
 * appends an immutable history row, then records an audit event.
 *
 * Write order (D-09): (1) atomic CAS ticket update, (2) history append,
 * (3) audit.record(). Failures after (1) are logged with requestId; no rollback.
 */
const mongoose = require('mongoose');

const logger = require('../../shared/logger');
const { AppError } = require('../../shared/AppError');
const { TICKET_STATUSES, TRANSITION_SOURCES } = require('../../constants/ticketStatus');
const audit = require('../audit');
const { Ticket } = require('./ticket.model');
const { TicketStatusHistory } = require('./ticketStatusHistory.model');
const { evaluateTransition } = require('./ticket.policy');
const { loadTicketForUser } = require('./ticket.access');

const SYSTEM_ACTOR = Object.freeze({ _id: null, role: 'SYSTEM', name: 'System' });

function asObjectId(value) {
  if (!value) return null;
  if (value instanceof mongoose.Types.ObjectId) return value;
  return new mongoose.Types.ObjectId(String(value));
}

function normalizeReason(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildSetUpdate(ticket, toStatus, { resolutionSummary, actorId, now }) {
  const set = {
    status: toStatus,
    lastActivityAt: now,
  };

  if (toStatus === TICKET_STATUSES.RESOLVED) {
    set.resolvedById = asObjectId(actorId);
    set.resolvedAt = now;
    set.resolutionSummary = String(resolutionSummary).trim();
    set.closedAt = null;
  }

  if (toStatus === TICKET_STATUSES.CLOSED) {
    set.closedAt = now;
  }

  if (toStatus === TICKET_STATUSES.REOPENED) {
    set.reopenCount = Number(ticket.reopenCount || 0) + 1;
    // D-14.7: keep old resolution summary until re-resolved.
    set.closedAt = null;
  }

  // When resuming work, keep resolved/closed stamps as historical fields?
  // The spec only defines setting them on resolve/close/reopen; do not clear
  // resolvedAt/resolvedById except by overwrite on next RESOLVED.
  return { $set: set };
}

/**
 * Run the CAS status update. Returns the updated ticket document (lean=false)
 * or null when the expected status no longer matches.
 */
async function casUpdate(ticketId, fromStatus, update) {
  return Ticket.findOneAndUpdate(
    { _id: asObjectId(ticketId), status: fromStatus },
    update,
    { new: true }
  ).exec();
}

/**
 * Apply a validated transition to an already-loaded ticket.
 *
 * @param {object} options
 * @param {object} options.ticket loaded ticket document (Mongoose doc)
 * @param {object} options.actor user doc or SYSTEM_ACTOR
 * @param {string} options.toStatus
 * @param {string} [options.reason]
 * @param {string} [options.resolutionSummary]
 * @param {string} [options.requestId]
 * @param {Date} [options.now]
 * @param {string} [options.source]
 * @returns {Promise<object>} updated ticket document
 */
async function applyTransition({
  ticket,
  actor,
  toStatus,
  reason,
  resolutionSummary,
  requestId,
  now = new Date(),
  source = TRANSITION_SOURCES.TRANSITION,
  auditAction,
} = {}) {
  const fromStatus = ticket.status;
  const decision = evaluateTransition(actor, ticket, toStatus, { now, source });

  if (!decision.ok) {
    throw new AppError(decision.code, undefined, decision.message, decision.details);
  }

  const actorId = actor && actor._id ? actor._id : null;
  const actorRole = actor && actor.role ? actor.role : 'SYSTEM';
  const normalizedReason = normalizeReason(reason);

  const updated = await casUpdate(
    ticket._id,
    fromStatus,
    buildSetUpdate(ticket, toStatus, {
      resolutionSummary,
      actorId,
      now,
    })
  );

  if (!updated) {
    // Compare-and-set lost the race (or ticket changed underneath us).
    throw new AppError(
      'TICKET_INVALID_TRANSITION',
      undefined,
      `Cannot transition ticket from ${fromStatus} to ${toStatus}.`
    );
  }

  try {
    await TicketStatusHistory.create({
      ticketId: updated._id,
      fromStatus,
      toStatus,
      changedById: actorId,
      changedByRole: actorRole,
      reason: normalizedReason,
    });
  } catch (error) {
    logger.error('Ticket history write failed after status transition (no rollback in prototype).', {
      requestId: requestId || null,
      ticketId: String(updated._id),
      fromStatus,
      toStatus,
      error,
    });
  }

  // Audit failures propagate (D-18), except we are not in the login-failed case.
  await audit.record({
    actor: actorId ? actor : null,
    actorRole,
    action: auditAction || 'TICKET_STATUS_CHANGED',
    targetType: 'TICKET',
    targetId: updated._id,
    before: { status: fromStatus },
    after: updated,
    metadata: { fromStatus, toStatus },
  });

  return updated;
}

/**
 * User-initiated transition (POST /tickets/:id/transitions, or internal calls
 * such as BE-11 auto-resume that act as the user).
 */
async function transition(user, ticketId, payload = {}, options = {}) {
  const ticket = await loadTicketForUser(user, ticketId);
  const updated = await applyTransition({
    ticket,
    actor: user,
    toStatus: payload.toStatus,
    reason: payload.reason,
    resolutionSummary: payload.resolutionSummary,
    requestId: options.requestId,
    now: options.now || new Date(),
    source: TRANSITION_SOURCES.TRANSITION,
  });

  // Return a fully populated detail view through the normal read path.
  return loadTicketForUser(user, updated._id);
}

/**
 * System transition used by auto-close. Bypasses user access checks but still
 * uses the same CAS + history + audit path.
 */
async function transitionSystem(
  ticket,
  toStatus,
  { reason, requestId, now = new Date(), auditAction } = {}
) {
  return applyTransition({
    ticket,
    actor: SYSTEM_ACTOR,
    toStatus,
    reason,
    requestId,
    now,
    source: TRANSITION_SOURCES.SYSTEM,
    auditAction,
  });
}

module.exports = {
  applyTransition,
  transition,
  transitionSystem,
  SYSTEM_ACTOR,
};
