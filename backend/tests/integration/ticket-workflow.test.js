/**
 * BE-08 integration tests: workflow engine (FSM, history, auto-close).
 *
 * Every acceptance criterion has at least one test prefixed with its AC id.
 * Tickets are moved into preconditions via direct DB updates where later
 * tickets (assignment/feedback/messages) do not exist yet; status mutations
 * under test go through the real transition endpoint/FSM.
 */
const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { loginAs } = require('../helpers/auth');
const { createTicketAs } = require('../helpers/tickets');
const app = require('../../src/app');
const { ROLES } = require('../../src/constants/roles');
const catalog = require('../../src/modules/catalog');
const { Ticket } = require('../../src/modules/tickets/ticket.model');
const { TicketStatusHistory } = require('../../src/modules/tickets/ticketStatusHistory.model');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const { runSeed } = require('../../src/scripts/seedInit');
const { loginLimiter } = require('../../src/modules/auth/auth.routes');

const SEED_ENV = Object.freeze({
  MONGO_URI: process.env.MONGO_URI,
  ADMIN_FULL_NAME: 'System Administrator',
  ADMIN_EMAIL: 'admin@resolve-with-0.edu',
  ADMIN_INITIAL_PASSWORD: 'ChangeMe@1234',
});

async function resetLoginLimiter() {
  await loginLimiter.resetKey('127.0.0.1');
  await loginLimiter.resetKey('::ffff:127.0.0.1');
}

function auth(session) {
  return session.authHeader;
}

async function committeeByCode(code) {
  const committee = await catalog.findCommitteeByCode(code);
  if (!committee) throw new Error(`Committee ${code} was not seeded.`);
  return committee;
}

async function seedAndLogin() {
  await runSeed(SEED_ENV);
  const general = await committeeByCode('COMM_GEN');
  const academic = await committeeByCode('COMM_ACAD');
  const generalCategory = await catalog.findCategoryByName('General');

  const student = await loginAs(ROLES.STUDENT, {}, app);
  const otherStudent = await loginAs(ROLES.STUDENT, {}, app);
  const committeeStudent = await loginAs(ROLES.COMMITTEE_STUDENT, { committeeIds: [general._id] }, app);
  const otherCommitteeStudent = await loginAs(
    ROLES.COMMITTEE_STUDENT,
    { committeeIds: [general._id] },
    app
  );
  const committeeFaculty = await loginAs(ROLES.COMMITTEE_FACULTY, { committeeIds: [general._id] }, app);
  const otherFaculty = await loginAs(ROLES.COMMITTEE_FACULTY, { committeeIds: [academic._id] }, app);
  const admin = await loginAs(ROLES.ADMIN, {}, app);

  return {
    general,
    academic,
    generalCategory,
    student,
    otherStudent,
    committeeStudent,
    otherCommitteeStudent,
    committeeFaculty,
    otherFaculty,
    admin,
  };
}

async function forceTicketState(ticketId, patch) {
  await Ticket.updateOne({ _id: ticketId }, { $set: patch });
  return Ticket.findById(ticketId).exec();
}

function postTransition(session, ticketId, body) {
  return request(app)
    .post(`/api/v1/tickets/${ticketId}/transitions`)
    .set('Authorization', auth(session))
    .send(body);
}

function getDetail(session, ticketId) {
  return request(app).get(`/api/v1/tickets/${ticketId}`).set('Authorization', auth(session));
}

describe('BE-08 workflow engine', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    await resetLoginLimiter();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  test('AC-1: matrix rows (D-14 edits) allow valid transitions and reject invalid ones', async () => {
    const ctx = await seedAndLogin();

    const matrix = [
      // OPEN
      { from: 'OPEN', to: 'UNDER_REVIEW', as: 'committeeFaculty', body: {}, expect: 200 },
      { from: 'OPEN', to: 'ASSIGNED', as: 'committeeFaculty', body: {}, expect: 409, code: 'TICKET_INVALID_TRANSITION' },
      { from: 'OPEN', to: 'RESOLVED', as: 'committeeFaculty', body: { resolutionSummary: 'x'.repeat(25) }, expect: 409, code: 'TICKET_INVALID_TRANSITION' },
      // UNDER_REVIEW
      { from: 'UNDER_REVIEW', to: 'ASSIGNED', as: 'committeeFaculty', body: {}, expect: 409, code: 'TICKET_INVALID_TRANSITION' },
      { from: 'UNDER_REVIEW', to: 'RESOLVED', as: 'committeeFaculty', body: { resolutionSummary: 'Resolved directly after review by faculty.' }, expect: 200 },
      { from: 'UNDER_REVIEW', to: 'IN_PROGRESS', as: 'committeeFaculty', body: {}, expect: 409, code: 'TICKET_INVALID_TRANSITION' },
      // ASSIGNED
      { from: 'ASSIGNED', to: 'IN_PROGRESS', as: 'committeeFaculty', body: {}, assignee: 'committeeFaculty', expect: 200 },
      { from: 'ASSIGNED', to: 'IN_PROGRESS', as: 'committeeStudent', body: {}, assignee: 'committeeStudent', expect: 200 },
      { from: 'ASSIGNED', to: 'RESOLVED', as: 'committeeFaculty', body: { resolutionSummary: 'x'.repeat(25) }, assignee: 'committeeFaculty', expect: 409, code: 'TICKET_INVALID_TRANSITION' },
      // IN_PROGRESS
      { from: 'IN_PROGRESS', to: 'WAITING_FOR_INFORMATION', as: 'committeeFaculty', body: { reason: 'Need more supporting documents from you.' }, assignee: 'committeeFaculty', expect: 200 },
      { from: 'IN_PROGRESS', to: 'WAITING_FOR_INFORMATION', as: 'committeeStudent', body: { reason: 'Need more supporting documents from you.' }, assignee: 'committeeStudent', expect: 200 },
      { from: 'IN_PROGRESS', to: 'RESOLVED', as: 'committeeFaculty', body: { resolutionSummary: 'Issue fixed and verified with the department.' }, assignee: 'committeeFaculty', expect: 200 },
      { from: 'IN_PROGRESS', to: 'CLOSED', as: 'committeeFaculty', body: {}, assignee: 'committeeFaculty', expect: 409, code: 'TICKET_INVALID_TRANSITION' },
      // WAITING_FOR_INFORMATION
      { from: 'WAITING_FOR_INFORMATION', to: 'IN_PROGRESS', as: 'student', body: {}, expect: 200 },
      { from: 'WAITING_FOR_INFORMATION', to: 'IN_PROGRESS', as: 'committeeFaculty', body: {}, expect: 200 },
      { from: 'WAITING_FOR_INFORMATION', to: 'RESOLVED', as: 'committeeFaculty', body: { resolutionSummary: 'x'.repeat(25) }, expect: 409, code: 'TICKET_INVALID_TRANSITION' },
      // RESOLVED
      { from: 'RESOLVED', to: 'CLOSED', as: 'student', body: {}, expect: 200 },
      { from: 'RESOLVED', to: 'REOPENED', as: 'student', body: { reason: 'The issue is still not fixed on my side.' }, expect: 200 },
      { from: 'RESOLVED', to: 'REOPENED', as: 'committeeFaculty', body: { reason: 'Reopened after committee review found gaps.' }, expect: 200 },
      { from: 'RESOLVED', to: 'CLOSED', as: 'committeeFaculty', body: {}, expect: 403, code: 'RBAC_FORBIDDEN' },
      { from: 'RESOLVED', to: 'IN_PROGRESS', as: 'committeeFaculty', body: {}, expect: 409, code: 'TICKET_INVALID_TRANSITION' },
      // REOPENED
      { from: 'REOPENED', to: 'IN_PROGRESS', as: 'committeeFaculty', body: {}, expect: 200 },
      { from: 'REOPENED', to: 'ASSIGNED', as: 'committeeFaculty', body: {}, expect: 409, code: 'TICKET_INVALID_TRANSITION' },
      { from: 'REOPENED', to: 'CLOSED', as: 'student', body: {}, expect: 409, code: 'TICKET_INVALID_TRANSITION' },
    ];

    for (const [index, row] of matrix.entries()) {
      const ticket = await createTicketAs(ctx.student.user, {
        subject: `Matrix case ${index} ${row.from} to ${row.to}`,
        categoryId: ctx.generalCategory._id,
      });

      const patch = { status: row.from, lastActivityAt: new Date() };
      if (row.from === 'RESOLVED' || row.from === 'CLOSED') {
        patch.resolvedAt = new Date();
        patch.resolvedById = ctx.committeeFaculty.user._id;
        patch.resolutionSummary = 'Previously resolved for setup.';
      }
      if (row.from === 'CLOSED') {
        patch.closedAt = new Date();
      }
      if (row.assignee) {
        patch.currentAssigneeId = ctx[row.assignee].user._id;
      }
      await forceTicketState(ticket._id, patch);

      const actor = ctx[row.as];
      const response = await postTransition(actor, ticket._id, { toStatus: row.to, ...row.body });

      expect([row.from, row.to, row.as, response.status]).toEqual([row.from, row.to, row.as, row.expect]);
      if (row.expect === 200) {
        expect(response.body.success).toBe(true);
        expect(response.body.data.status).toBe(row.to);
        expect(response.body.data.id).toBe(String(ticket._id));
        expect(response.body.data.actions).toEqual(expect.any(Object));
      } else {
        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe(row.code);
      }
    }
  });

  test('AC-2: toStatus ASSIGNED via transitions returns 409 TICKET_INVALID_TRANSITION (D-14.1)', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, { categoryId: ctx.generalCategory._id });

    const response = await postTransition(ctx.committeeFaculty, ticket._id, { toStatus: 'ASSIGNED' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('TICKET_INVALID_TRANSITION');
  });

  test('AC-3: payload rules require resolutionSummary for RESOLVED and reason for WAITING_FOR_INFORMATION/REOPENED', async () => {
    const ctx = await seedAndLogin();

    const waitingTicket = await createTicketAs(ctx.student.user, {
      subject: 'Waiting payload rule case',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(waitingTicket._id, {
      status: 'IN_PROGRESS',
      currentAssigneeId: ctx.committeeFaculty.user._id,
    });
    const missingReason = await postTransition(ctx.committeeFaculty, waitingTicket._id, {
      toStatus: 'WAITING_FOR_INFORMATION',
    });
    expect(missingReason.status).toBe(400);
    expect(missingReason.body.error.code).toBe('VALIDATION_ERROR');
    expect(missingReason.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'reason' })])
    );

    const shortReason = await postTransition(ctx.committeeFaculty, waitingTicket._id, {
      toStatus: 'WAITING_FOR_INFORMATION',
      reason: 'too short',
    });
    expect(shortReason.status).toBe(400);
    expect(shortReason.body.error.code).toBe('VALIDATION_ERROR');

    const resolveTicket = await createTicketAs(ctx.student.user, {
      subject: 'Resolve payload rule case',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(resolveTicket._id, {
      status: 'IN_PROGRESS',
      currentAssigneeId: ctx.committeeFaculty.user._id,
    });
    const missingSummary = await postTransition(ctx.committeeFaculty, resolveTicket._id, {
      toStatus: 'RESOLVED',
    });
    expect(missingSummary.status).toBe(400);
    expect(missingSummary.body.error.code).toBe('VALIDATION_ERROR');
    expect(missingSummary.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'resolutionSummary' })])
    );

    const shortSummary = await postTransition(ctx.committeeFaculty, resolveTicket._id, {
      toStatus: 'RESOLVED',
      resolutionSummary: 'too short',
    });
    expect(shortSummary.status).toBe(400);
    expect(shortSummary.body.error.code).toBe('VALIDATION_ERROR');

    const reopenTicket = await createTicketAs(ctx.student.user, {
      subject: 'Reopen payload rule case',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(reopenTicket._id, {
      status: 'RESOLVED',
      resolvedAt: new Date(),
      resolvedById: ctx.committeeFaculty.user._id,
      resolutionSummary: 'Resolved earlier.',
    });
    const missingReopenReason = await postTransition(ctx.student, reopenTicket._id, {
      toStatus: 'REOPENED',
    });
    expect(missingReopenReason.status).toBe(400);
    expect(missingReopenReason.body.error.code).toBe('VALIDATION_ERROR');
    expect(missingReopenReason.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'reason' })])
    );
  });

  test('AC-4: COMMITTEE_STUDENT can only do assignee transitions ASSIGNED->IN_PROGRESS and IN_PROGRESS->WAITING_FOR_INFORMATION', async () => {
    const ctx = await seedAndLogin();

    const assignedTicket = await createTicketAs(ctx.student.user, {
      subject: 'Assignee-only student case',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(assignedTicket._id, {
      status: 'ASSIGNED',
      currentAssigneeId: ctx.committeeStudent.user._id,
    });

    const ok = await postTransition(ctx.committeeStudent, assignedTicket._id, { toStatus: 'IN_PROGRESS' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('IN_PROGRESS');

    // Not the assignee => 403.
    const otherAssigned = await createTicketAs(ctx.student.user, {
      subject: 'Other assignee student case',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(otherAssigned._id, {
      status: 'ASSIGNED',
      currentAssigneeId: ctx.otherCommitteeStudent.user._id,
    });
    const notAssignee = await postTransition(ctx.committeeStudent, otherAssigned._id, { toStatus: 'IN_PROGRESS' });
    expect(notAssignee.status).toBe(403);
    expect(notAssignee.body.error.code).toBe('RBAC_FORBIDDEN');

    // COMMITTEE_STUDENT attempting RESOLVED => 403 (role not allowed for that edge).
    const inProgress = await createTicketAs(ctx.student.user, {
      subject: 'Student cannot resolve case',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(inProgress._id, {
      status: 'IN_PROGRESS',
      currentAssigneeId: ctx.committeeStudent.user._id,
    });
    const resolveAttempt = await postTransition(ctx.committeeStudent, inProgress._id, {
      toStatus: 'RESOLVED',
      resolutionSummary: 'This should not be accepted from a student member.',
    });
    expect(resolveAttempt.status).toBe(403);
    expect(resolveAttempt.body.error.code).toBe('RBAC_FORBIDDEN');

    // Also cannot do IN_PROGRESS -> WAITING_FOR_INFORMATION when not assignee.
    const inProgressOther = await createTicketAs(ctx.student.user, {
      subject: 'Student not assignee waiting case',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(inProgressOther._id, {
      status: 'IN_PROGRESS',
      currentAssigneeId: ctx.otherCommitteeStudent.user._id,
    });
    const waitingAttempt = await postTransition(ctx.committeeStudent, inProgressOther._id, {
      toStatus: 'WAITING_FOR_INFORMATION',
      reason: 'Need more information from the complainant.',
    });
    expect(waitingAttempt.status).toBe(403);
    expect(waitingAttempt.body.error.code).toBe('RBAC_FORBIDDEN');
  });

  test('AC-5: complainant can transition only own ticket; wrong committee/ownership is 403 RBAC_FORBIDDEN', async () => {
    const ctx = await seedAndLogin();

    const own = await createTicketAs(ctx.student.user, {
      subject: 'Own waiting ticket',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(own._id, { status: 'WAITING_FOR_INFORMATION' });
    const ownResume = await postTransition(ctx.student, own._id, { toStatus: 'IN_PROGRESS' });
    expect(ownResume.status).toBe(200);

    const ownResolved = await createTicketAs(ctx.student.user, {
      subject: 'Own resolved ticket',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(ownResolved._id, {
      status: 'RESOLVED',
      resolvedAt: new Date(),
      resolvedById: ctx.committeeFaculty.user._id,
      resolutionSummary: 'Resolved for ownership test.',
    });
    const ownClose = await postTransition(ctx.student, ownResolved._id, { toStatus: 'CLOSED' });
    expect(ownClose.status).toBe(200);

    const ownResolved2 = await createTicketAs(ctx.student.user, {
      subject: 'Own resolved reopen ticket',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(ownResolved2._id, {
      status: 'RESOLVED',
      resolvedAt: new Date(),
      resolvedById: ctx.committeeFaculty.user._id,
      resolutionSummary: 'Resolved for reopen ownership test.',
    });
    const ownReopen = await postTransition(ctx.student, ownResolved2._id, {
      toStatus: 'REOPENED',
      reason: 'The issue is still happening after the fix.',
    });
    expect(ownReopen.status).toBe(200);

    // Other complainant cannot transition someone else's ticket.
    const otherTicket = await createTicketAs(ctx.student.user, {
      subject: 'Not your ticket',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(otherTicket._id, { status: 'WAITING_FOR_INFORMATION' });
    const wrongOwner = await postTransition(ctx.otherStudent, otherTicket._id, { toStatus: 'IN_PROGRESS' });
    expect(wrongOwner.status).toBe(403);
    expect(wrongOwner.body.error.code).toBe('RBAC_FORBIDDEN');

    // Wrong committee faculty is also blocked by scope.
    const fresh = await createTicketAs(ctx.student.user, {
      subject: 'Wrong committee faculty case',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(fresh._id, { status: 'WAITING_FOR_INFORMATION' });
    const wrongCommitteeFaculty = await postTransition(ctx.otherFaculty, fresh._id, { toStatus: 'IN_PROGRESS' });
    expect(wrongCommitteeFaculty.status).toBe(403);
    expect(wrongCommitteeFaculty.body.error.code).toBe('RBAC_FORBIDDEN');
  });

  test('AC-6: reopen policy enforces window/max from env and increments reopenCount on success', async () => {
    const ctx = await seedAndLogin();
    const env = require('../../src/config/env');
    const originalWindow = env.REOPEN_WINDOW_DAYS;
    const originalMax = env.MAX_REOPENS_ALLOWED;

    try {
      // Use non-default values to prove env (not hard-coded 7/2) is read.
      env.REOPEN_WINDOW_DAYS = 3;
      env.MAX_REOPENS_ALLOWED = 1;

      const ticket = await createTicketAs(ctx.student.user, {
        subject: 'Reopen window case',
        categoryId: ctx.generalCategory._id,
      });
      await forceTicketState(ticket._id, {
        status: 'RESOLVED',
        resolvedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000), // 4 days ago (> 3)
        resolvedById: ctx.committeeFaculty.user._id,
        resolutionSummary: 'Resolved earlier.',
        reopenCount: 0,
      });

      const expired = await postTransition(ctx.student, ticket._id, {
        toStatus: 'REOPENED',
        reason: 'The issue is still happening after the fix.',
      });
      expect(expired.status).toBe(409);
      expect(expired.body.error.code).toBe('TICKET_REOPEN_POLICY_VIOLATION');

      // Within window succeeds and increments reopenCount.
      await forceTicketState(ticket._id, {
        resolvedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago (<= 3)
        reopenCount: 0,
      });
      const reopened = await postTransition(ctx.student, ticket._id, {
        toStatus: 'REOPENED',
        reason: 'The issue is still happening after the fix.',
      });
      expect(reopened.status).toBe(200);
      expect(reopened.body.data.status).toBe('REOPENED');
      expect(reopened.body.data.reopenCount).toBe(1);

      // Resolve again, then max-reopens blocks.
      await forceTicketState(ticket._id, {
        status: 'RESOLVED',
        resolvedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        resolvedById: ctx.committeeFaculty.user._id,
        resolutionSummary: 'Resolved again.',
        // reopenCount is already 1
      });
      const maxed = await postTransition(ctx.student, ticket._id, {
        toStatus: 'REOPENED',
        reason: 'Still broken after the second resolution attempt.',
      });
      expect(maxed.status).toBe(409);
      expect(maxed.body.error.code).toBe('TICKET_REOPEN_POLICY_VIOLATION');
    } finally {
      env.REOPEN_WINDOW_DAYS = originalWindow;
      env.MAX_REOPENS_ALLOWED = originalMax;
    }
  });

  test('AC-7: resolve sets resolvedById/At/summary and close sets closedAt', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      subject: 'Resolve and close fields case',
      categoryId: ctx.generalCategory._id,
    });

    await forceTicketState(ticket._id, {
      status: 'IN_PROGRESS',
      currentAssigneeId: ctx.committeeFaculty.user._id,
    });

    const before = await Ticket.findById(ticket._id).lean();
    expect(before.resolvedAt).toBeNull();
    expect(before.resolvedById).toBeNull();
    expect(before.closedAt).toBeNull();

    const resolutionSummary = 'The lab equipment was repaired and verified by the technician.';
    const resolved = await postTransition(ctx.committeeFaculty, ticket._id, {
      toStatus: 'RESOLVED',
      resolutionSummary,
    });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.status).toBe('RESOLVED');
    expect(resolved.body.data.resolution.summary).toBe(resolutionSummary);
    expect(resolved.body.data.resolution.resolvedBy.id).toBe(String(ctx.committeeFaculty.user._id));
    expect(resolved.body.data.resolution.resolvedAt).toEqual(expect.any(String));
    expect(resolved.body.data.closedAt).toBeNull();

    const storedResolved = await Ticket.findById(ticket._id).lean();
    expect(String(storedResolved.resolvedById)).toBe(String(ctx.committeeFaculty.user._id));
    expect(storedResolved.resolvedAt).toBeInstanceOf(Date);
    expect(storedResolved.resolutionSummary).toBe(resolutionSummary);
    expect(storedResolved.closedAt).toBeNull();

    const closed = await postTransition(ctx.student, ticket._id, { toStatus: 'CLOSED' });
    expect(closed.status).toBe(200);
    expect(closed.body.data.status).toBe('CLOSED');
    expect(closed.body.data.closedAt).toEqual(expect.any(String));

    const storedClosed = await Ticket.findById(ticket._id).lean();
    expect(storedClosed.closedAt).toBeInstanceOf(Date);
  });

  test('AC-8: concurrent different transitions from same state yield one success and one 409 (CAS)', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      subject: 'CAS race case',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(ticket._id, {
      status: 'IN_PROGRESS',
      currentAssigneeId: ctx.committeeFaculty.user._id,
    });

    // Two different but individually-valid transitions from IN_PROGRESS.
    const [a, b] = await Promise.all([
      postTransition(ctx.committeeFaculty, ticket._id, {
        toStatus: 'RESOLVED',
        resolutionSummary: 'Resolved directly during the concurrent race test.',
      }),
      postTransition(ctx.committeeFaculty, ticket._id, {
        toStatus: 'WAITING_FOR_INFORMATION',
        reason: 'Need more information while another transition races.',
      }),
    ]);

    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([200, 409]);

    const success = a.status === 200 ? a : b;
    const failure = a.status === 200 ? b : a;
    expect(['RESOLVED', 'WAITING_FOR_INFORMATION']).toContain(success.body.data.status);
    expect(failure.body.error.code).toBe('TICKET_INVALID_TRANSITION');

    const history = await TicketStatusHistory.find({ ticketId: ticket._id }).lean();
    const statusChanges = history.filter((h) => h.fromStatus === 'IN_PROGRESS');
    expect(statusChanges).toHaveLength(1);
  });

  test('AC-9: transition appends immutable history, TICKET_STATUS_CHANGED audit (whitelisted state), and bumps lastActivityAt', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      subject: 'History and audit case',
      categoryId: ctx.generalCategory._id,
    });

    const before = await Ticket.findById(ticket._id).lean();
    await forceTicketState(ticket._id, {
      status: 'IN_PROGRESS',
      currentAssigneeId: ctx.committeeFaculty.user._id,
      lastActivityAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const reason = 'Need the original receipt and supporting documents.';
    const response = await postTransition(ctx.committeeFaculty, ticket._id, {
      toStatus: 'WAITING_FOR_INFORMATION',
      reason,
    });
    expect(response.status).toBe(200);

    const after = await Ticket.findById(ticket._id).lean();
    expect(new Date(after.lastActivityAt).getTime()).toBeGreaterThan(new Date(before.lastActivityAt).getTime());

    const history = await TicketStatusHistory.find({ ticketId: ticket._id }).sort({ createdAt: 1 }).lean();
    const last = history[history.length - 1];
    expect(last).toMatchObject({
      fromStatus: 'IN_PROGRESS',
      toStatus: 'WAITING_FOR_INFORMATION',
      changedByRole: ROLES.COMMITTEE_FACULTY,
      reason,
    });
    expect(String(last.changedById)).toBe(String(ctx.committeeFaculty.user._id));

    const auditRow = await AuditLog.findOne({
      action: 'TICKET_STATUS_CHANGED',
      targetId: ticket._id,
    }).lean();
    expect(auditRow).not.toBeNull();
    expect(auditRow.actorRole).toBe(ROLES.COMMITTEE_FACULTY);
    expect(auditRow.beforeState).toEqual({ status: 'IN_PROGRESS' });
    // D-18 whitelist only.
    expect(auditRow.afterState).toMatchObject({
      status: 'WAITING_FOR_INFORMATION',
      priority: expect.any(String),
      currentAssigneeId: ctx.committeeFaculty.user._id,
      categoryId: ctx.generalCategory._id,
      committeeId: ctx.general._id,
    });
    expect(auditRow.afterState.subject).toBeUndefined();
    expect(auditRow.afterState.description).toBeUndefined();
    expect(auditRow.afterState.resolutionSummary).toBeUndefined();
  });

  test('AC-10: auto-close closes overdue RESOLVED tickets on detail/list/summary, is idempotent, capped at 50, and audits as SYSTEM', async () => {
    const ctx = await seedAndLogin();
    const env = require('../../src/config/env');
    const originalWindow = env.REOPEN_WINDOW_DAYS;

    try {
      env.REOPEN_WINDOW_DAYS = 2;

      const makeOverdueResolved = async (subject) => {
        const t = await createTicketAs(ctx.student.user, { subject, categoryId: ctx.generalCategory._id });
        await forceTicketState(t._id, {
          status: 'RESOLVED',
          resolvedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          resolvedById: ctx.committeeFaculty.user._id,
          resolutionSummary: 'Resolved earlier.',
          lastActivityAt: new Date('2026-01-01T00:00:00.000Z'),
        });
        return t;
      };

      // Detail trigger
      const detailTicket = await makeOverdueResolved('Auto-close detail trigger case');
      const detail = await getDetail(ctx.student, detailTicket._id);
      expect(detail.status).toBe(200);
      expect(detail.body.data.status).toBe('CLOSED');
      expect(detail.body.data.closedAt).toEqual(expect.any(String));

      // List trigger
      const listTicket = await makeOverdueResolved('Auto-close list trigger case');
      const list = await request(app).get('/api/v1/tickets').set('Authorization', auth(ctx.student));
      expect(list.status).toBe(200);
      const listed = list.body.data.find((item) => item.id === String(listTicket._id));
      expect(listed.status).toBe('CLOSED');

      // Summary trigger
      const summaryTicket = await makeOverdueResolved('Auto-close summary trigger case');
      const summary = await request(app).get('/api/v1/tickets/summary').set('Authorization', auth(ctx.student));
      expect(summary.status).toBe(200);
      // summary was computed after auto-close hook ran; the ticket is closed now
      const summaryStored = await Ticket.findById(summaryTicket._id).lean();
      expect(summaryStored.status).toBe('CLOSED');
      expect(summary.body.data.byStatus.CLOSED).toBeGreaterThanOrEqual(1);

      // System history/audit for the detail-triggered ticket
      const history = await TicketStatusHistory.find({ ticketId: detailTicket._id }).sort({ createdAt: 1 }).lean();
      const autoRow = history.find((h) => h.toStatus === 'CLOSED' && h.changedByRole === 'SYSTEM');
      expect(autoRow).toBeTruthy();
      expect(autoRow.fromStatus).toBe('RESOLVED');
      expect(autoRow.changedById).toBeNull();
      expect(autoRow.reason).toBe('Auto-closed after reopen window');

      const autoAudit = await AuditLog.findOne({
        action: 'TICKET_AUTO_CLOSED',
        targetId: detailTicket._id,
      }).lean();
      expect(autoAudit).not.toBeNull();
      expect(autoAudit.actorRole).toBe('SYSTEM');
      expect(autoAudit.actorId).toBeNull();
      expect(autoAudit.beforeState).toEqual({ status: 'RESOLVED' });
      expect(autoAudit.afterState.status).toBe('CLOSED');

      // Idempotent: calling detail again does not create another close row.
      const detailAgain = await getDetail(ctx.student, detailTicket._id);
      expect(detailAgain.status).toBe(200);
      const historyAfter = await TicketStatusHistory.find({ ticketId: detailTicket._id, toStatus: 'CLOSED' }).lean();
      expect(historyAfter).toHaveLength(1);

      // <= 50 rows per call.
      const ids = [];
      for (let i = 0; i < 55; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        const t = await makeOverdueResolved(`Auto-close cap case ${i}`);
        ids.push(t._id);
      }
      const { autoCloseExpired } = require('../../src/modules/tickets/ticket.autoClose');
      const closedCount = await autoCloseExpired({});
      expect(closedCount).toBe(50);
      const stillResolved = await Ticket.countDocuments({ _id: { $in: ids }, status: 'RESOLVED' });
      expect(stillResolved).toBe(5);
    } finally {
      env.REOPEN_WINDOW_DAYS = originalWindow;
    }
  });

  test('AC-11: GET /tickets/:id/history returns ascending STATUS_CHANGE entries, masks actors for COMMITTEE_STUDENT, and rejects ADMIN', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      subject: 'History endpoint case',
      categoryId: ctx.generalCategory._id,
    });

    // Move through a couple of transitions to build history.
    await forceTicketState(ticket._id, { status: 'UNDER_REVIEW' });
    // Add a manual transition via endpoint
    const resolved = await postTransition(ctx.committeeFaculty, ticket._id, {
      toStatus: 'RESOLVED',
      resolutionSummary: 'Resolved for history endpoint verification.',
    });
    expect(resolved.status).toBe(200);

    // Add a system auto-close row directly via auto-close to include a SYSTEM row.
    const env = require('../../src/config/env');
    const originalWindow = env.REOPEN_WINDOW_DAYS;
    env.REOPEN_WINDOW_DAYS = 1;
    try {
      await forceTicketState(ticket._id, {
        resolvedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      });
      const { autoCloseExpired } = require('../../src/modules/tickets/ticket.autoClose');
      await autoCloseExpired({ _id: ticket._id });
    } finally {
      env.REOPEN_WINDOW_DAYS = originalWindow;
    }

    const response = await request(app)
      .get(`/api/v1/tickets/${ticket._id}/history`)
      .set('Authorization', auth(ctx.committeeFaculty));
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.meta).toMatchObject({ page: 1, limit: 20 });
    expect(response.body.data.length).toBeGreaterThanOrEqual(2);

    // ascending by at
    const ats = response.body.data.map((entry) => new Date(entry.at).getTime());
    for (let i = 1; i < ats.length; i += 1) {
      expect(ats[i]).toBeGreaterThanOrEqual(ats[i - 1]);
    }

    for (const entry of response.body.data) {
      expect(entry.type).toBe('STATUS_CHANGE');
      expect(entry.actor).toEqual(expect.any(Object));
      expect(entry.actor.name).toEqual(expect.any(String));
      expect(entry.actor.role).toEqual(expect.any(String));
      expect(Object.keys(entry).sort()).toEqual(['actor', 'at', 'fromStatus', 'reason', 'toStatus', 'type'].sort());
    }

    const systemRow = response.body.data.find((entry) => entry.actor.role === 'SYSTEM');
    expect(systemRow).toBeTruthy();
    expect(systemRow.actor).toEqual({ name: 'System', role: 'SYSTEM' });
    expect(systemRow.actor.id).toBeUndefined();
    expect(systemRow.toStatus).toBe('CLOSED');

    // COMMITTEE_STUDENT sees masked actors (no id).
    const masked = await request(app)
      .get(`/api/v1/tickets/${ticket._id}/history`)
      .set('Authorization', auth(ctx.committeeStudent));
    expect(masked.status).toBe(200);
    for (const entry of masked.body.data) {
      expect(entry.actor.id).toBeUndefined();
      expect(entry.actor.email).toBeUndefined();
    }

    // ADMIN is 403.
    const admin = await request(app)
      .get(`/api/v1/tickets/${ticket._id}/history`)
      .set('Authorization', auth(ctx.admin));
    expect(admin.status).toBe(403);
    expect(admin.body.error.code).toBe('RBAC_FORBIDDEN');
  });

  test('AC-12: actions.allowedTransitions matches what transition would accept for role x status', async () => {
    const ctx = await seedAndLogin();
    const policy = require('../../src/modules/tickets/ticket.policy');
    const { TICKET_STATUS_VALUES } = require('../../src/constants/ticketStatus');

    const rolesToUsers = {
      [ROLES.STUDENT]: ctx.student.user,
      [ROLES.FACULTY_STAFF]: (await loginAs(ROLES.FACULTY_STAFF, {}, app)).user,
      [ROLES.COMMITTEE_STUDENT]: ctx.committeeStudent.user,
      [ROLES.COMMITTEE_FACULTY]: ctx.committeeFaculty.user,
      [ROLES.ADMIN]: ctx.admin.user,
    };

    // Use real "now" and a recent resolvedAt so lazy auto-close does not
    // mutate the RESOLVED fixture during the detail-endpoint assertion.
    const now = new Date();
    const recentResolvedAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
    for (const status of TICKET_STATUS_VALUES) {
      const ticket = await createTicketAs(ctx.student.user, {
        subject: `Actions matrix ${status}`,
        categoryId: ctx.generalCategory._id,
      });
      await forceTicketState(ticket._id, {
        status,
        currentAssigneeId: ctx.committeeStudent.user._id,
        resolvedAt: status === 'RESOLVED' ? recentResolvedAt : null,
        resolvedById: status === 'RESOLVED' ? ctx.committeeFaculty.user._id : null,
        resolutionSummary: status === 'RESOLVED' ? 'Resolved for action matrix test.' : null,
        reopenCount: 0,
      });
      const stored = await Ticket.findById(ticket._id).lean();

      for (const [role, user] of Object.entries(rolesToUsers)) {
        const allowed = policy.allowedTransitions(user, stored, { now });

        // Build the same answer by probing evaluateTransition for every target status.
        const probe = [];
        for (const toStatus of TICKET_STATUS_VALUES) {
          const decision = policy.evaluateTransition(user, stored, toStatus, { now });
          if (decision.ok) {
            probe.push({ toStatus, requires: [...decision.rule.requires] });
          }
        }

        const sortKey = (a) => `${a.toStatus}:${a.requires.join(',')}`;
        expect([role, status, [...allowed].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))]).toEqual([
          role,
          status,
          [...probe].sort((a, b) => sortKey(a).localeCompare(sortKey(b))),
        ]);

        // Also assert the detail endpoint's actions.allowedTransitions matches policy for a scoped caller.
        if (role === ROLES.STUDENT) {
          // Re-force state because auto-close may run on detail reads in other iterations.
          await forceTicketState(ticket._id, {
            status,
            currentAssigneeId: ctx.committeeStudent.user._id,
            resolvedAt: status === 'RESOLVED' ? recentResolvedAt : null,
            resolvedById: status === 'RESOLVED' ? ctx.committeeFaculty.user._id : null,
            resolutionSummary: status === 'RESOLVED' ? 'Resolved for action matrix test.' : null,
            reopenCount: 0,
          });
          const detail = await getDetail(ctx.student, ticket._id);
          expect(detail.status).toBe(200);
          const detailAllowed = detail.body.data.actions.allowedTransitions;
          expect([...detailAllowed].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))).toEqual(
            [...allowed].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
          );
        }
      }
    }
  });
});
