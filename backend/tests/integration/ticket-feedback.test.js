/**
 * BE-10 integration tests: post-resolution feedback.
 *
 * Every acceptance criterion has at least one test prefixed with its AC id.
 * Status preconditions are forced directly in the DB; the mutation under test
 * always goes through the real HTTP endpoint.
 */
const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { loginAs } = require('../helpers/auth');
const { createTicketAs } = require('../helpers/tickets');
const app = require('../../src/app');
const { ROLES } = require('../../src/constants/roles');
const catalog = require('../../src/modules/catalog');
const { Ticket } = require('../../src/modules/tickets/ticket.model');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const { runSeed } = require('../../src/scripts/seedInit');
const { loginLimiter } = require('../../src/modules/auth/auth.routes');

const SEED_ENV = Object.freeze({
  MONGO_URI: process.env.MONGO_URI,
  ADMIN_FULL_NAME: 'System Administrator',
  ADMIN_EMAIL: 'admin@resolve-with-0.edu',
  ADMIN_INITIAL_PASSWORD: 'ChangeMe@1234',
});

const FEEDBACK_STATUS_MESSAGE = 'Feedback allowed only on resolved or closed grievances.';

async function resetLoginLimiter() {
  await loginLimiter.resetKey('127.0.0.1');
  await loginLimiter.resetKey('::ffff:127.0.0.1');
}

function auth(session) {
  return session.authHeader;
}

async function seedAndLogin() {
  await runSeed(SEED_ENV);
  const general = await catalog.findCommitteeByCode('COMM_GEN');
  const generalCategory = await catalog.findCategoryByName('General');

  const student = await loginAs(ROLES.STUDENT, {}, app);
  const otherStudent = await loginAs(ROLES.STUDENT, {}, app);
  const committeeStudent = await loginAs(
    ROLES.COMMITTEE_STUDENT,
    { committeeIds: [general._id] },
    app
  );
  const committeeFaculty = await loginAs(
    ROLES.COMMITTEE_FACULTY,
    { committeeIds: [general._id] },
    app
  );
  const admin = await loginAs(ROLES.ADMIN, {}, app);

  return {
    general,
    generalCategory,
    student,
    otherStudent,
    committeeStudent,
    committeeFaculty,
    admin,
  };
}

async function forceTicketState(ticketId, patch) {
  await Ticket.updateOne({ _id: ticketId }, { $set: patch });
  return Ticket.findById(ticketId).exec();
}

/** Resolution fields required by the DTO / FSM for RESOLVED or CLOSED rows. */
function resolvedPatch(ctx, overrides = {}) {
  return {
    status: 'RESOLVED',
    resolvedAt: new Date(),
    resolvedById: ctx.committeeFaculty.user._id,
    resolutionSummary: 'Issue investigated and resolved by the committee.',
    ...overrides,
  };
}

function submitFeedback(session, ticketId, body) {
  return request(app)
    .post(`/api/v1/tickets/${ticketId}/feedback`)
    .set('Authorization', auth(session))
    .send(body);
}

function getDetail(session, ticketId) {
  return request(app).get(`/api/v1/tickets/${ticketId}`).set('Authorization', auth(session));
}

function transition(session, ticketId, body) {
  return request(app)
    .post(`/api/v1/tickets/${ticketId}/transitions`)
    .set('Authorization', auth(session))
    .send(body);
}

describe('BE-10 feedback', () => {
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

  test('AC-1: owner submits {rating, comment} on RESOLVED and CLOSED tickets and gets 201 TicketDetail', async () => {
    const ctx = await seedAndLogin();

    const resolved = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(resolved._id, resolvedPatch(ctx));

    const first = await submitFeedback(ctx.student, resolved._id, {
      rating: 4,
      comment: '  Helpful response.  ',
    });
    expect(first.status).toBe(201);
    expect(first.body.success).toBe(true);
    expect(first.body.data.id).toBe(String(resolved._id));
    expect(first.body.data.feedback).toEqual({
      rating: 4,
      comment: 'Helpful response.',
      submittedAt: expect.any(String),
    });

    const stored = await Ticket.findById(resolved._id).lean();
    expect(stored.feedback.rating).toBe(4);
    expect(stored.feedback.comment).toBe('Helpful response.');
    expect(stored.feedback.submittedAt).toBeInstanceOf(Date);

    const closed = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(
      closed._id,
      resolvedPatch(ctx, { status: 'CLOSED', closedAt: new Date() })
    );
    const second = await submitFeedback(ctx.student, closed._id, { rating: 5 });
    expect(second.status).toBe(201);
    expect(second.body.data.feedback).toEqual({
      rating: 5,
      comment: null,
      submittedAt: expect.any(String),
    });

    // Spec 03 §3.5 validation: integer 1–5 rating, comment ≤1000.
    const third = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(third._id, resolvedPatch(ctx));

    const invalidBodies = [
      {},
      { rating: 0 },
      { rating: 6 },
      { rating: 2.5 },
      { rating: 'five' },
      { rating: 3, comment: 'x'.repeat(1001) },
    ];
    for (const body of invalidBodies) {
      const response = await submitFeedback(ctx.student, third._id, body);
      expect([JSON.stringify(body), response.status]).toEqual([JSON.stringify(body), 400]);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
    expect((await Ticket.findById(third._id).lean()).feedback.submittedAt).toBeNull();
  });

  test('AC-2: a second call gets 409 FEEDBACK_ALREADY_SUBMITTED and concurrent calls cannot both win', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(ticket._id, resolvedPatch(ctx));

    const first = await submitFeedback(ctx.student, ticket._id, {
      rating: 4,
      comment: 'First submission.',
    });
    expect(first.status).toBe(201);

    const duplicate = await submitFeedback(ctx.student, ticket._id, {
      rating: 1,
      comment: 'Second submission.',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('FEEDBACK_ALREADY_SUBMITTED');

    const stored = await Ticket.findById(ticket._id).lean();
    expect(stored.feedback.rating).toBe(4);
    expect(stored.feedback.comment).toBe('First submission.');

    // Concurrent submissions: the CAS on feedback.submittedAt lets exactly one win.
    const raced = await createTicketAs(ctx.student.user, {
      subject: 'Concurrent feedback race fixture',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(raced._id, resolvedPatch(ctx));

    const [a, b] = await Promise.all([
      submitFeedback(ctx.student, raced._id, { rating: 2 }),
      submitFeedback(ctx.student, raced._id, { rating: 5 }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.body.error.code).toBe('FEEDBACK_ALREADY_SUBMITTED');

    const racedStored = await Ticket.findById(raced._id).lean();
    expect(racedStored.feedback.submittedAt).toBeInstanceOf(Date);
    expect([2, 5]).toContain(racedStored.feedback.rating);
    expect(
      await AuditLog.countDocuments({
        action: 'TICKET_FEEDBACK_SUBMITTED',
        targetId: raced._id,
      })
    ).toBe(1);
  });

  test('AC-3: any other status is 400 VALIDATION_ERROR with the resolved/closed message', async () => {
    const ctx = await seedAndLogin();

    const statuses = [
      'OPEN',
      'UNDER_REVIEW',
      'ASSIGNED',
      'IN_PROGRESS',
      'WAITING_FOR_INFORMATION',
      'REOPENED',
    ];

    for (const status of statuses) {
      const ticket = await createTicketAs(ctx.student.user, {
        subject: `Feedback status case ${status}`,
        categoryId: ctx.generalCategory._id,
      });
      await forceTicketState(ticket._id, { status });

      const response = await submitFeedback(ctx.student, ticket._id, { rating: 3 });
      expect([status, response.status]).toEqual([status, 400]);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toBe(FEEDBACK_STATUS_MESSAGE);

      expect((await Ticket.findById(ticket._id).lean()).feedback.submittedAt).toBeNull();
    }
  });

  test('AC-4: non-owner complainants, committee roles and ADMIN get 403 RBAC_FORBIDDEN', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(ticket._id, resolvedPatch(ctx));

    const outsiders = [
      ctx.otherStudent,
      ctx.committeeStudent,
      ctx.committeeFaculty,
      ctx.admin,
    ];

    for (const session of outsiders) {
      const response = await submitFeedback(session, ticket._id, { rating: 5 });
      expect([session.user.role, response.status]).toEqual([session.user.role, 403]);
      expect(response.body.error.code).toBe('RBAC_FORBIDDEN');
    }

    expect((await Ticket.findById(ticket._id).lean()).feedback.submittedAt).toBeNull();
    expect(
      await AuditLog.countDocuments({
        action: 'TICKET_FEEDBACK_SUBMITTED',
        targetId: ticket._id,
      })
    ).toBe(0);
  });

  test('AC-5: audits TICKET_FEEDBACK_SUBMITTED with metadata {rating} only and bumps lastActivityAt', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    const oldActivity = new Date('2026-01-01T00:00:00.000Z');
    await forceTicketState(ticket._id, {
      ...resolvedPatch(ctx),
      lastActivityAt: oldActivity,
    });

    const comment = 'Sensitive free text that must never reach the audit log.';
    const response = await submitFeedback(ctx.student, ticket._id, { rating: 3, comment });
    expect(response.status).toBe(201);

    const stored = await Ticket.findById(ticket._id).lean();
    expect(new Date(stored.lastActivityAt).getTime()).toBeGreaterThan(oldActivity.getTime());

    const auditRow = await AuditLog.findOne({
      action: 'TICKET_FEEDBACK_SUBMITTED',
      targetId: ticket._id,
    }).lean();
    expect(auditRow).not.toBeNull();
    expect(auditRow.actorRole).toBe(ROLES.STUDENT);
    expect(String(auditRow.actorId)).toBe(String(ctx.student.user._id));
    expect(auditRow.metadata).toEqual({ rating: 3 });
    expect(JSON.stringify(auditRow)).not.toContain('Sensitive free text');
    expect(auditRow.afterState).toMatchObject({ status: 'RESOLVED' });
    // D-18: only whitelisted ticket state, never content or feedback text.
    expect(auditRow.afterState.subject).toBeUndefined();
    expect(auditRow.afterState.description).toBeUndefined();
    expect(auditRow.afterState.feedback).toBeUndefined();
  });

  test('AC-6: actions.canSubmitFeedback is true only for the owner on RESOLVED/CLOSED without feedback', async () => {
    const ctx = await seedAndLogin();

    const cases = [
      { status: 'OPEN', expected: false },
      { status: 'IN_PROGRESS', expected: false },
      { status: 'RESOLVED', expected: true },
      { status: 'CLOSED', expected: true },
    ];

    for (const [index, row] of cases.entries()) {
      const ticket = await createTicketAs(ctx.student.user, {
        subject: `Feedback actions case ${index} for ${row.status}`,
        categoryId: ctx.generalCategory._id,
      });

      let patch = { status: row.status };
      if (row.status === 'RESOLVED') patch = resolvedPatch(ctx);
      if (row.status === 'CLOSED') {
        patch = resolvedPatch(ctx, { status: 'CLOSED', closedAt: new Date() });
      }
      await forceTicketState(ticket._id, patch);

      const ownerDetail = await getDetail(ctx.student, ticket._id);
      expect(ownerDetail.status).toBe(200);
      expect([row.status, ownerDetail.body.data.actions.canSubmitFeedback]).toEqual([
        row.status,
        row.expected,
      ]);

      // Committee faculty can read the ticket but never gets the action.
      const facultyDetail = await getDetail(ctx.committeeFaculty, ticket._id);
      expect(facultyDetail.status).toBe(200);
      expect(facultyDetail.body.data.actions.canSubmitFeedback).toBe(false);
    }

    // Once submitted the action flips off even while the ticket stays RESOLVED.
    const submitted = await createTicketAs(ctx.student.user, {
      subject: 'Feedback action flips after submission',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(submitted._id, resolvedPatch(ctx));
    expect((await getDetail(ctx.student, submitted._id)).body.data.actions.canSubmitFeedback).toBe(
      true
    );
    expect((await submitFeedback(ctx.student, submitted._id, { rating: 5 })).status).toBe(201);
    expect((await getDetail(ctx.student, submitted._id)).body.data.actions.canSubmitFeedback).toBe(
      false
    );
  });

  test('AC-7: committee roles see feedback in detail and feedback survives reopen/re-resolve', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(ticket._id, resolvedPatch(ctx));

    const submitted = await submitFeedback(ctx.student, ticket._id, {
      rating: 2,
      comment: 'Partial resolution only.',
    });
    expect(submitted.status).toBe(201);
    const feedback = submitted.body.data.feedback;

    for (const session of [ctx.committeeStudent, ctx.committeeFaculty]) {
      const detail = await getDetail(session, ticket._id);
      expect(detail.status).toBe(200);
      expect(detail.body.data.feedback).toEqual(feedback);
    }

    // D-14.7: reopen keeps the old feedback and it can never be submitted again.
    const reopen = await transition(ctx.student, ticket._id, {
      toStatus: 'REOPENED',
      reason: 'The issue happened again after the resolution.',
    });
    expect(reopen.status).toBe(200);

    const afterReopen = await getDetail(ctx.student, ticket._id);
    expect(afterReopen.body.data.status).toBe('REOPENED');
    expect(afterReopen.body.data.feedback).toEqual(feedback);
    expect(afterReopen.body.data.actions.canSubmitFeedback).toBe(false);

    // Re-resolve: feedback is still present and the once-per-ticket rule holds.
    expect(
      (await transition(ctx.committeeFaculty, ticket._id, { toStatus: 'IN_PROGRESS' })).status
    ).toBe(200);
    const reResolved = await transition(ctx.committeeFaculty, ticket._id, {
      toStatus: 'RESOLVED',
      resolutionSummary: 'Investigated again and resolved for good.',
    });
    expect(reResolved.status).toBe(200);
    expect(reResolved.body.data.feedback).toEqual(feedback);

    const again = await submitFeedback(ctx.student, ticket._id, { rating: 5 });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('FEEDBACK_ALREADY_SUBMITTED');
  });
});
