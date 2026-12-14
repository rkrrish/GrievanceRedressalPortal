/**
 * Ticket lifecycle statuses and FSM transition map (spec 03 §3.4, ADD D-14).
 *
 * The FSM map is data-only: `ticket.policy.js` / `ticket.fsm.js` interpret it.
 * Keys are fromStatus -> toStatus -> rule. `via` declares which path may invoke
 * the edge: TRANSITION (POST /tickets/:id/transitions), ASSIGNMENT (BE-09
 * internal assignment operation), or SYSTEM (lazy auto-close). A single edge may
 * allow multiple vias (RESOLVED -> CLOSED).
 *
 * D-14 edits applied:
 * - ASSIGNED is assignment-only (never via /transitions).
 * - RESOLVED -> CLOSED is complainant-confirm or SYSTEM auto-close (no faculty).
 * - RESOLVED -> REOPENED allowed for complainant (own) and COMMITTEE_FACULTY.
 * - REOPENED -> ASSIGNED is assignment-only.
 */
const { ROLES } = require('./roles');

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

const TRANSITION_SOURCES = Object.freeze({
  TRANSITION: 'TRANSITION',
  ASSIGNMENT: 'ASSIGNMENT',
  SYSTEM: 'SYSTEM',
});

const TRANSITION_REQUIREMENTS = Object.freeze({
  REASON: 'reason',
  RESOLUTION_SUMMARY: 'resolutionSummary',
});

// Helper to freeze rule objects consistently.
const rule = ({ roles, requires = [], via }) =>
  Object.freeze({
    roles: Object.freeze([...roles]),
    requires: Object.freeze([...requires]),
    via: Object.freeze([...via]),
  });

/**
 * Full FSM map (fromStatus -> toStatus -> rule).
 *
 * Role lists are the roles that may initiate the edge via the declared source;
 * ticket.policy.js applies the finer ownership/assignee/reopen-window checks.
 */
const TICKET_TRANSITIONS = Object.freeze({
  [TICKET_STATUSES.OPEN]: Object.freeze({
    [TICKET_STATUSES.UNDER_REVIEW]: rule({
      roles: [ROLES.COMMITTEE_FACULTY],
      via: [TRANSITION_SOURCES.TRANSITION],
    }),
    [TICKET_STATUSES.ASSIGNED]: rule({
      roles: [ROLES.COMMITTEE_FACULTY],
      via: [TRANSITION_SOURCES.ASSIGNMENT],
    }),
  }),
  [TICKET_STATUSES.UNDER_REVIEW]: Object.freeze({
    [TICKET_STATUSES.ASSIGNED]: rule({
      roles: [ROLES.COMMITTEE_FACULTY],
      via: [TRANSITION_SOURCES.ASSIGNMENT],
    }),
    [TICKET_STATUSES.RESOLVED]: rule({
      roles: [ROLES.COMMITTEE_FACULTY],
      requires: [TRANSITION_REQUIREMENTS.RESOLUTION_SUMMARY],
      via: [TRANSITION_SOURCES.TRANSITION],
    }),
  }),
  [TICKET_STATUSES.ASSIGNED]: Object.freeze({
    [TICKET_STATUSES.IN_PROGRESS]: rule({
      roles: [ROLES.COMMITTEE_STUDENT, ROLES.COMMITTEE_FACULTY],
      via: [TRANSITION_SOURCES.TRANSITION],
    }),
  }),
  [TICKET_STATUSES.IN_PROGRESS]: Object.freeze({
    [TICKET_STATUSES.WAITING_FOR_INFORMATION]: rule({
      roles: [ROLES.COMMITTEE_STUDENT, ROLES.COMMITTEE_FACULTY],
      requires: [TRANSITION_REQUIREMENTS.REASON],
      via: [TRANSITION_SOURCES.TRANSITION],
    }),
    [TICKET_STATUSES.RESOLVED]: rule({
      roles: [ROLES.COMMITTEE_FACULTY],
      requires: [TRANSITION_REQUIREMENTS.RESOLUTION_SUMMARY],
      via: [TRANSITION_SOURCES.TRANSITION],
    }),
  }),
  [TICKET_STATUSES.WAITING_FOR_INFORMATION]: Object.freeze({
    [TICKET_STATUSES.IN_PROGRESS]: rule({
      roles: [ROLES.STUDENT, ROLES.FACULTY_STAFF, ROLES.COMMITTEE_FACULTY],
      via: [TRANSITION_SOURCES.TRANSITION],
    }),
  }),
  [TICKET_STATUSES.RESOLVED]: Object.freeze({
    [TICKET_STATUSES.CLOSED]: rule({
      roles: [ROLES.STUDENT, ROLES.FACULTY_STAFF],
      via: [TRANSITION_SOURCES.TRANSITION, TRANSITION_SOURCES.SYSTEM],
    }),
    [TICKET_STATUSES.REOPENED]: rule({
      roles: [ROLES.STUDENT, ROLES.FACULTY_STAFF, ROLES.COMMITTEE_FACULTY],
      requires: [TRANSITION_REQUIREMENTS.REASON],
      via: [TRANSITION_SOURCES.TRANSITION],
    }),
  }),
  [TICKET_STATUSES.REOPENED]: Object.freeze({
    [TICKET_STATUSES.IN_PROGRESS]: rule({
      roles: [ROLES.COMMITTEE_FACULTY],
      via: [TRANSITION_SOURCES.TRANSITION],
    }),
    [TICKET_STATUSES.ASSIGNED]: rule({
      roles: [ROLES.COMMITTEE_FACULTY],
      via: [TRANSITION_SOURCES.ASSIGNMENT],
    }),
  }),
  [TICKET_STATUSES.CLOSED]: Object.freeze({}),
});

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
  TRANSITION_SOURCES,
  TRANSITION_REQUIREMENTS,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_VALUES,
};
