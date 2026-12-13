/**
 * Ticket lifecycle statuses (spec 03 §3.4).
 *
 * The transition matrix itself belongs to BE-08 (`modules/tickets/ticket.policy.js`).
 * BE-00 deliberately ships an empty, frozen placeholder so later tickets own the FSM
 * without changing this public constant's shape.
 */
const TICKET_STATUSES = Object.freeze({
  OPEN: 'OPEN',
  UNDER_REVIEW: 'UNDER_REVIEW',
  ASSIGNED: 'ASSIGNED',
  IN_PROGRESS: 'IN_PROGRESS',
  WAITING_FOR_INFORMATION: 'WAITING_FOR_INFORMATION',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED',
  REOPENED: 'REOPENED',
});

const TICKET_STATUS_VALUES = Object.freeze(Object.values(TICKET_STATUSES));

/**
 * Empty FSM placeholder. BE-08 replaces the contents (same export name/shape):
 * `{ [fromStatus]: { [toStatus]: { roles: [...], requires: [...] } } }`.
 */
const TICKET_TRANSITIONS = Object.freeze({});

const TICKET_PRIORITIES = Object.freeze({
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  URGENT: 'URGENT',
});

const TICKET_PRIORITY_VALUES = Object.freeze(Object.values(TICKET_PRIORITIES));

module.exports = {
  TICKET_STATUSES,
  TICKET_STATUS_VALUES,
  TICKET_TRANSITIONS,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_VALUES,
};
