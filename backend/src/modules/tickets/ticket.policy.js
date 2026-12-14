/**
 * Ticket policy (ADD D.3, D-12/D-13/D-14/D-19/D-20).
 *
 * Pure functions only: no DB, no req/res. The detail DTO builds its `actions`
 * block exclusively from these functions, and ticket.fsm.js / ticket.service.js
 * use the same rules so "what the UI shows" and "what the API accepts" cannot
 * drift.
 */
const env = require('../../config/env');
const { ROLES, COMPLAINANT_ROLES, COMMITTEE_ROLES } = require('../../constants/roles');
const {
  TICKET_STATUSES,
  TICKET_TRANSITIONS,
  TRANSITION_SOURCES,
} = require('../../constants/ticketStatus');

const { CLOSED } = TICKET_STATUSES;

function isComplainant(user) {
  return Boolean(user) && COMPLAINANT_ROLES.includes(user.role);
}

function isCommitteeMember(user) {
  return Boolean(user) && COMMITTEE_ROLES.includes(user.role);
}

function isCommitteeStudent(user) {
  return Boolean(user) && user.role === ROLES.COMMITTEE_STUDENT;
}

function isCommitteeFaculty(user) {
  return Boolean(user) && user.role === ROLES.COMMITTEE_FACULTY;
}

function idOf(value) {
  if (value == null) return null;
  if (typeof value === 'object') return String(value._id ?? value.id ?? value);
  return String(value);
}

function isTicketOwner(user, ticket) {
  return isComplainant(user) && idOf(ticket?.requesterId) === idOf(user?._id);
}

function isInTicketCommittee(user, ticket) {
  if (!isCommitteeMember(user)) return false;
  const ticketCommitteeId = idOf(ticket?.committeeId);
  return (user.committeeIds || []).some((committeeId) => String(committeeId) === ticketCommitteeId);
}

function isCurrentAssignee(user, ticket) {
  const assigneeId = idOf(ticket?.currentAssigneeId);
  return Boolean(assigneeId) && assigneeId === idOf(user?._id);
}

function isOpen(ticket) {
  return Boolean(ticket) && ticket.status !== CLOSED;
}

function canViewTicket(user, ticket) {
  if (!user || !ticket) return false;
  if (isTicketOwner(user, ticket)) return true;
  if (isCommitteeMember(user, ticket)) return isInTicketCommittee(user, ticket);
  // ADMIN never reads ticket content (D-12).
  return false;
}

function canPostMessage(user, ticket, isInternal = false) {
  if (!canViewTicket(user, ticket) || !isOpen(ticket)) return false;

  if (isComplainant(user)) {
    return isInternal === false;
  }

  if (isCommitteeStudent(user)) {
    if (!isInTicketCommittee(user, ticket)) return false;
    return isInternal ? true : isCurrentAssignee(user, ticket);
  }

  if (isCommitteeFaculty(user)) {
    return isInTicketCommittee(user, ticket);
  }

  return false;
}

/**
 * Structured message-post decision (BE-11, D-13/D-20): maps the message rules
 * to the exact API error code. `canPostMessage` stays the boolean source of
 * truth used by the detail `actions` block; this only distinguishes the denial.
 *
 * @param {object} user
 * @param {object} ticket
 * @param {boolean} [isInternal]
 * @returns {{ok: true} | {ok: false, code: string, message: string}}
 */
function evaluateMessage(user, ticket, isInternal = false) {
  if (!ticket) {
    return { ok: false, code: 'RESOURCE_NOT_FOUND', message: 'Ticket not found.' };
  }

  if (ticket.status === CLOSED) {
    return {
      ok: false,
      code: 'TICKET_CLOSED',
      message: 'This ticket is closed and can no longer be updated.',
    };
  }

  if (canPostMessage(user, ticket, isInternal)) {
    return { ok: true };
  }

  // D-20: complainants may never write internal notes (distinct from RBAC).
  if (isInternal && isComplainant(user)) {
    return {
      ok: false,
      code: 'INTERNAL_NOTE_FORBIDDEN',
      message: 'Complainants cannot post internal committee notes.',
    };
  }

  return {
    ok: false,
    code: 'RBAC_FORBIDDEN',
    message: 'You are not allowed to post this message.',
  };
}

/**
 * D-14.5 auto-resume: a complainant's public reply on a
 * WAITING_FOR_INFORMATION ticket resumes it to IN_PROGRESS as that user.
 *
 * @param {object} user
 * @param {object} ticket
 * @param {boolean} [isInternal]
 * @returns {boolean}
 */
function shouldAutoResume(user, ticket, isInternal = false) {
  return (
    isInternal === false &&
    isComplainant(user) &&
    isTicketOwner(user, ticket) &&
    ticket?.status === TICKET_STATUSES.WAITING_FOR_INFORMATION
  );
}

function canUpload(user, ticket) {
  if (!canViewTicket(user, ticket) || !isOpen(ticket)) return false;

  if (isComplainant(user)) return true;

  if (isCommitteeStudent(user)) {
    return isInTicketCommittee(user, ticket) && isCurrentAssignee(user, ticket);
  }

  if (isCommitteeFaculty(user)) {
    return isInTicketCommittee(user, ticket);
  }

  return false;
}

// Assignment is invalid in RESOLVED/CLOSED (D-14.1); priority only in CLOSED.
const ASSIGNMENT_BLOCKED_STATUSES = Object.freeze([
  TICKET_STATUSES.RESOLVED,
  TICKET_STATUSES.CLOSED,
]);

/**
 * COMMITTEE_FACULTY of the ticket's committee may assign/reassign while the
 * ticket is in a non-terminal state (D-14.1).
 */
function canAssign(user, ticket) {
  if (!isCommitteeFaculty(user) || !ticket) return false;
  if (!isInTicketCommittee(user, ticket)) return false;
  return !ASSIGNMENT_BLOCKED_STATUSES.includes(ticket.status);
}

/**
 * COMMITTEE_FACULTY of the ticket's committee may change priority until the
 * ticket is CLOSED (BE-09 AC-6).
 */
function canChangePriority(user, ticket) {
  if (!isCommitteeFaculty(user) || !ticket) return false;
  if (!isInTicketCommittee(user, ticket)) return false;
  return ticket.status !== CLOSED;
}

// Feedback is once per ticket, owner-only, and survives reopen (D-14.7).
const FEEDBACK_ALLOWED_STATUSES = Object.freeze([
  TICKET_STATUSES.RESOLVED,
  TICKET_STATUSES.CLOSED,
]);

function hasSubmittedFeedback(ticket) {
  return Boolean(ticket?.feedback?.submittedAt);
}

/**
 * Only the complainant who owns the ticket may rate it, only once, and only
 * after it has been RESOLVED or CLOSED (BE-10, D-14.7).
 */
function canSubmitFeedback(user, ticket) {
  if (!isTicketOwner(user, ticket)) return false;
  if (!FEEDBACK_ALLOWED_STATUSES.includes(ticket.status)) return false;
  return !hasSubmittedFeedback(ticket);
}

/**
 * Reopen policy (D-14.2): window from resolvedAt and max count, both env-driven.
 * @param {object} ticket
 * @param {Date} [now]
 * @returns {{ok: boolean, reason: string|null}}
 */
function evaluateReopenPolicy(ticket, now = new Date()) {
  const resolvedAt = ticket?.resolvedAt ? new Date(ticket.resolvedAt) : null;
  if (!resolvedAt || Number.isNaN(resolvedAt.getTime())) {
    return { ok: false, reason: 'Ticket has no resolution timestamp.' };
  }

  const windowDays = Number(env.REOPEN_WINDOW_DAYS);
  const maxReopens = Number(env.MAX_REOPENS_ALLOWED);
  const deadlineMs = resolvedAt.getTime() + windowDays * 24 * 60 * 60 * 1000;

  if (now.getTime() > deadlineMs) {
    return { ok: false, reason: 'Reopen window has expired.' };
  }
  if (Number(ticket.reopenCount || 0) >= maxReopens) {
    return { ok: false, reason: 'Maximum reopen count reached.' };
  }

  return { ok: true, reason: null };
}

/**
 * Whether a role is allowed to invoke a transition edge, given ticket context.
 * This is the single source of truth for role/ownership/assignee checks.
 */
function isActorAllowedForTransition(user, ticket, rule) {
  if (!user || !ticket || !rule) return false;
  if (!rule.roles.includes(user.role)) return false;

  // Committee-student transitions are assignee-only (D-13, AC-4).
  if (isCommitteeStudent(user)) {
    return isInTicketCommittee(user, ticket) && isCurrentAssignee(user, ticket);
  }

  if (isCommitteeFaculty(user)) {
    return isInTicketCommittee(user, ticket);
  }

  if (isComplainant(user)) {
    return isTicketOwner(user, ticket);
  }

  // SYSTEM has no user record; system paths are invoked internally.
  return false;
}

/**
 * Allowed transitions for the given user+ticket, as the API would accept.
 *
 * @param {object} user
 * @param {object} ticket
 * @param {{now?: Date, source?: string}} [options]
 * @returns {Array<{toStatus: string, requires: string[]}>}
 */
function allowedTransitions(user, ticket, options = {}) {
  const { now = new Date(), source = TRANSITION_SOURCES.TRANSITION } = options;
  const fromStatus = ticket?.status;
  const edges = TICKET_TRANSITIONS[fromStatus];
  if (!edges) return [];

  const allowed = [];
  for (const [toStatus, transitionRule] of Object.entries(edges)) {
    if (!transitionRule.via.includes(source)) continue;
    if (!isActorAllowedForTransition(user, ticket, transitionRule)) continue;

    if (toStatus === TICKET_STATUSES.REOPENED) {
      const reopen = evaluateReopenPolicy(ticket, now);
      if (!reopen.ok) continue;
    }

    allowed.push({ toStatus, requires: [...transitionRule.requires] });
  }

  return allowed;
}

/**
 * Evaluate one requested transition. Returns a structured decision so the FSM
 * can map it to the exact error code the ticket/spec requires.
 *
 * @returns {{ok: true, rule: object} | {ok: false, code: string, message: string, details?: object}}
 */
function evaluateTransition(user, ticket, toStatus, options = {}) {
  const { now = new Date(), source = TRANSITION_SOURCES.TRANSITION } = options;
  const fromStatus = ticket?.status;
  const edges = TICKET_TRANSITIONS[fromStatus] || {};
  const transitionRule = edges[toStatus];

  // No such edge (or unknown target) => invalid transition.
  if (!transitionRule) {
    return {
      ok: false,
      code: 'TICKET_INVALID_TRANSITION',
      message: `Cannot transition ticket from ${fromStatus} to ${toStatus}.`,
    };
  }

  // Edge exists but not invokable via this source (e.g. ASSIGNED via /transitions).
  if (!transitionRule.via.includes(source)) {
    return {
      ok: false,
      code: 'TICKET_INVALID_TRANSITION',
      message: `Cannot transition ticket from ${fromStatus} to ${toStatus} via this operation.`,
    };
  }

  // System-source transitions are internal; no user ownership/role checks.
  if (source === TRANSITION_SOURCES.SYSTEM) {
    if (toStatus === TICKET_STATUSES.REOPENED) {
      const reopen = evaluateReopenPolicy(ticket, now);
      if (!reopen.ok) {
        return { ok: false, code: 'TICKET_REOPEN_POLICY_VIOLATION', message: reopen.reason };
      }
    }
    return { ok: true, rule: transitionRule };
  }

  // Role not in the edge at all (e.g. COMMITTEE_STUDENT trying to RESOLVE) => RBAC.
  if (!transitionRule.roles.includes(user?.role)) {
    return {
      ok: false,
      code: 'RBAC_FORBIDDEN',
      message: 'You are not allowed to perform this transition.',
    };
  }

  // Role is in the edge but context fails (not assignee / wrong committee / not owner).
  if (!isActorAllowedForTransition(user, ticket, transitionRule)) {
    if (isCommitteeStudent(user) && !isCurrentAssignee(user, ticket)) {
      // D-13/AC-4: student may act only as assignee.
      return {
        ok: false,
        code: 'RBAC_FORBIDDEN',
        message: 'Only the current assignee may perform this transition.',
      };
    }
    return {
      ok: false,
      code: 'RBAC_FORBIDDEN',
      message: 'You are not allowed to perform this transition for this ticket.',
    };
  }

  // Reopen window/count policy (D-14.2).
  if (toStatus === TICKET_STATUSES.REOPENED) {
    const reopen = evaluateReopenPolicy(ticket, now);
    if (!reopen.ok) {
      return {
        ok: false,
        code: 'TICKET_REOPEN_POLICY_VIOLATION',
        message: reopen.reason,
      };
    }
  }

  return { ok: true, rule: transitionRule };
}

function getPolicy() {
  return {
    canPostMessage,
    canUpload,
    allowedTransitions,
    canAssign,
    canChangePriority,
    canSubmitFeedback,
    evaluateMessage,
    shouldAutoResume,
  };
}

module.exports = {
  canViewTicket,
  canPostMessage,
  canUpload,
  canAssign,
  canChangePriority,
  canSubmitFeedback,
  allowedTransitions,
  evaluateMessage,
  shouldAutoResume,
  evaluateReopenPolicy,
  evaluateTransition,
  getPolicy,
  isOpen,
  isTicketOwner,
  isCurrentAssignee,
};
