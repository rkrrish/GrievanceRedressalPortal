/**
 * BE-09 integration tests: assignment & priority.
 *
 * Every acceptance criterion has at least one test prefixed with its AC id.
 * Status preconditions are forced directly in the DB; the mutations under
 * test always go through the real HTTP endpoints.
 */
const mongoose = require('mongoose');
const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { createTestUser, loginAs } = require('../helpers/auth');
const { createTicketAs } = require('../helpers/tickets');
const app = require('../../src/app');
const { ROLES } = require('../../src/constants/roles');
const catalog = require('../../src/modules/catalog');
const users = require('../../src/modules/users');
const { Ticket } = require('../../src/modules/tickets/ticket.model');
const { TicketAssignment } = require('../../src/modules/tickets/ticketAssignment.model');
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

async function seedAndLogin() {
  await runSeed(SEED_ENV);
  const general = await catalog.findCommitteeByCode('COMM_GEN');
  const academic = await catalog.findCommitteeByCode('COMM_ACAD');
  const generalCategory = await catalog.findCategoryByName('General');

  const student = await loginAs(ROLES.STUDENT, {}, app);
  const committeeStudent = await loginAs(
    ROLES.COMMITTEE_STUDENT,
    { committeeIds: [general._id] },
    app
  );
  const otherCommitteeStudent = await loginAs(
    ROLES.COMMITTEE_STUDENT,
    { committeeIds: [general._id] },
    app
  );
  const committeeFaculty = await loginAs(
    ROLES.COMMITTEE_FACULTY,
    { committeeIds: [general._id] },
    app
  );
  const otherFaculty = await loginAs(
    ROLES.COMMITTEE_FACULTY,
    { committeeIds: [academic._id] },
    app
  );
  const admin = await loginAs(ROLES.ADMIN, {}, app);

  return {
    general,
    academic,
    generalCategory,
    student,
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

function assignAs(session, ticketId, body) {
  return request(app)
    .post(`/api/v1/tickets/${ticketId}/assignments`)
    .set('Authorization', auth(session))
    .send(body);
}

function patchPriority(session, ticketId, body) {
  return request(app)
    .patch(`/api/v1/tickets/${ticketId}/priority`)
    .set('Authorization', auth(session))
    .send(body);
}

function getDetail(session, ticketId) {
  return request(app).get(`/api/v1/tickets/${ticketId}`).set('Authorization', auth(session));
}

describe('BE-09 assignment & priority', () => {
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

  test('AC-1: only COMMITTEE_FACULTY of the ticket committee may assign; others get 403 RBAC_FORBIDDEN', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const body = { assignedToId: String(ctx.committeeStudent.user._id) };
    const outsiders = [ctx.student, ctx.committeeStudent, ctx.admin, ctx.otherFaculty];

    for (const session of outsiders) {
      const response = await assignAs(session, ticket._id, body);
      expect([session.user.role, response.status]).toEqual([session.user.role, 403]);
      expect(response.body.error.code).toBe('RBAC_FORBIDDEN');
    }

    // No assignment happened for any of the rejected callers.
    expect(await TicketAssignment.countDocuments({ ticketId: ticket._id })).toBe(0);

    const ok = await assignAs(ctx.committeeFaculty, ticket._id, body);
    expect(ok.status).toBe(200);
    expect(ok.body.data.assignee.id).toBe(String(ctx.committeeStudent.user._id));
  });

  test('AC-2: assignee must be an active committee member of the ticket committee, else 400 ASSIGNEE_INVALID', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const inactiveMember = await createTestUser({
      role: ROLES.COMMITTEE_STUDENT,
      committeeIds: [ctx.general._id],
      isActive: false,
    });

    const invalidAssignees = [
      ctx.student.user._id, // complainant role
      ctx.admin.user._id, // admin role
      ctx.otherFaculty.user._id, // committee role but wrong committee
      inactiveMember._id, // inactive
      new mongoose.Types.ObjectId(), // unknown user
    ];

    for (const assignedToId of invalidAssignees) {
      const response = await assignAs(ctx.committeeFaculty, ticket._id, {
        assignedToId: String(assignedToId),
      });
      expect([String(assignedToId), response.status]).toEqual([String(assignedToId), 400]);
      expect(response.body.error.code).toBe('ASSIGNEE_INVALID');
    }

    // Both eligible committee roles in the ticket's committee succeed.
    for (const assignee of [ctx.committeeStudent.user, ctx.committeeFaculty.user]) {
      const ok = await assignAs(ctx.committeeFaculty, ticket._id, {
        assignedToId: String(assignee._id),
      });
      expect(ok.status).toBe(200);
      expect(ok.body.data.assignee.id).toBe(String(assignee._id));
    }
  });

  test('AC-3: status behaviour matches D-14.1 for every starting status', async () => {
    const ctx = await seedAndLogin();

    const rows = [
      { from: 'OPEN', expected: 'ASSIGNED', writesHistory: true },
      { from: 'UNDER_REVIEW', expected: 'ASSIGNED', writesHistory: true },
      { from: 'REOPENED', expected: 'ASSIGNED', writesHistory: true },
      { from: 'ASSIGNED', expected: 'ASSIGNED', writesHistory: false },
      { from: 'IN_PROGRESS', expected: 'IN_PROGRESS', writesHistory: false },
      { from: 'WAITING_FOR_INFORMATION', expected: 'WAITING_FOR_INFORMATION', writesHistory: false },
      { from: 'RESOLVED', expected: 409, writesHistory: false },
      { from: 'CLOSED', expected: 409, writesHistory: false },
    ];

    for (const [index, row] of rows.entries()) {
      const ticket = await createTicketAs(ctx.student.user, {
        subject: `Assignment status case ${index} from ${row.from}`,
        categoryId: ctx.generalCategory._id,
      });

      const patch = { status: row.from, lastActivityAt: new Date() };
      if (row.from === 'RESOLVED' || row.from === 'CLOSED') {
        patch.resolvedAt = new Date();
        patch.resolvedById = ctx.committeeFaculty.user._id;
        patch.resolutionSummary = 'Previously resolved for assignment setup.';
      }
      if (row.from === 'CLOSED') patch.closedAt = new Date();
      await forceTicketState(ticket._id, patch);

      const historyBefore = await TicketStatusHistory.countDocuments({ ticketId: ticket._id });

      const response = await assignAs(ctx.committeeFaculty, ticket._id, {
        assignedToId: String(ctx.committeeStudent.user._id),
      });

      if (row.expected === 409) {
        expect([row.from, response.status]).toEqual([row.from, 409]);
        expect(response.body.error.code).toBe('TICKET_INVALID_TRANSITION');
        expect(await TicketAssignment.countDocuments({ ticketId: ticket._id })).toBe(0);
        continue;
      }

      expect([row.from, response.status]).toEqual([row.from, 200]);
      expect(response.body.data.status).toBe(row.expected);
      expect(response.body.data.assignee.id).toBe(String(ctx.committeeStudent.user._id));

      const historyAfter = await TicketStatusHistory.countDocuments({ ticketId: ticket._id });
      expect([row.from, historyAfter - historyBefore]).toEqual([row.from, row.writesHistory ? 1 : 0]);

      if (row.writesHistory) {
        const lastHistory = await TicketStatusHistory.findOne({ ticketId: ticket._id })
          .sort({ createdAt: -1, _id: -1 })
          .lean();
        expect(lastHistory.fromStatus).toBe(row.from);
        expect(lastHistory.toStatus).toBe('ASSIGNED');
        expect(String(lastHistory.changedById)).toBe(String(ctx.committeeFaculty.user._id));
      }
    }
  });

  test('AC-4: assignment sets the assignee, appends the row, audits TICKET_ASSIGNED, bumps lastActivityAt and is CAS-safe', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(ticket._id, {
      lastActivityAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const note = 'Please investigate the hostel gate issue.';
    const response = await assignAs(ctx.committeeFaculty, ticket._id, {
      assignedToId: String(ctx.committeeStudent.user._id),
      note,
    });
    expect(response.status).toBe(200);

    const stored = await Ticket.findById(ticket._id).lean();
    expect(String(stored.currentAssigneeId)).toBe(String(ctx.committeeStudent.user._id));
    expect(stored.status).toBe('ASSIGNED');
    expect(new Date(stored.lastActivityAt).getTime()).toBeGreaterThan(
      new Date('2026-01-01T00:00:00.000Z').getTime()
    );

    const assignment = await TicketAssignment.findOne({ ticketId: ticket._id }).lean();
    expect(String(assignment.assignedToId)).toBe(String(ctx.committeeStudent.user._id));
    expect(String(assignment.assignedById)).toBe(String(ctx.committeeFaculty.user._id));
    expect(assignment.note).toBe(note);

    const auditRow = await AuditLog.findOne({
      action: 'TICKET_ASSIGNED',
      targetId: ticket._id,
    }).lean();
    expect(auditRow).not.toBeNull();
    expect(auditRow.actorRole).toBe(ROLES.COMMITTEE_FACULTY);
    expect(String(auditRow.actorId)).toBe(String(ctx.committeeFaculty.user._id));
    expect(auditRow.beforeState).toMatchObject({ status: 'OPEN', currentAssigneeId: null });
    expect(auditRow.afterState).toMatchObject({
      status: 'ASSIGNED',
      currentAssigneeId: stored.currentAssigneeId,
      priority: stored.priority,
      categoryId: stored.categoryId,
      committeeId: stored.committeeId,
    });
    // D-18: no ticket content in the audit state.
    expect(auditRow.afterState.subject).toBeUndefined();
    expect(auditRow.afterState.description).toBeUndefined();
    expect(auditRow.metadata.assignedToId).toBe(String(ctx.committeeStudent.user._id));
    expect(auditRow.metadata.statusChanged).toBe(true);

    // CAS: a concurrent status change between load and update makes the assignment lose.
    const racedTicket = await createTicketAs(ctx.student.user, {
      subject: 'CAS race assignment fixture',
      categoryId: ctx.generalCategory._id,
    });

    const originalFindById = users.findById;
    let raced = false;
    const spy = jest.spyOn(users, 'findById').mockImplementation(async (...args) => {
      // `authenticate` also calls findById(callerId); only interleave on the
      // assignment's assignee lookup, which happens after the ticket is loaded.
      if (!raced && String(args[0]) === String(ctx.committeeStudent.user._id)) {
        raced = true;
        await Ticket.updateOne(
          { _id: racedTicket._id },
          { $set: { status: 'UNDER_REVIEW' } }
        ).exec();
      }
      return originalFindById(...args);
    });

    try {
      const stale = await assignAs(ctx.committeeFaculty, racedTicket._id, {
        assignedToId: String(ctx.committeeStudent.user._id),
      });
      expect(raced).toBe(true);
      expect(stale.status).toBe(409);
      expect(stale.body.error.code).toBe('TICKET_INVALID_TRANSITION');
    } finally {
      spy.mockRestore();
    }

    expect(await TicketAssignment.countDocuments({ ticketId: racedTicket._id })).toBe(0);
    expect(
      await AuditLog.countDocuments({ action: 'TICKET_ASSIGNED', targetId: racedTicket._id })
    ).toBe(0);
    const racedStored = await Ticket.findById(racedTicket._id).lean();
    expect(racedStored.currentAssigneeId).toBeNull();
    expect(racedStored.status).toBe('UNDER_REVIEW');
  });

  test('AC-5: reassignment appends a new row and assignment history is never updated', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const first = await assignAs(ctx.committeeFaculty, ticket._id, {
      assignedToId: String(ctx.committeeStudent.user._id),
      note: 'First assignment.',
    });
    expect(first.status).toBe(200);

    const second = await assignAs(ctx.committeeFaculty, ticket._id, {
      assignedToId: String(ctx.committeeFaculty.user._id),
      note: 'Escalated to faculty.',
    });
    expect(second.status).toBe(200);

    const rows = await TicketAssignment.find({ ticketId: ticket._id }).sort({ _id: 1 }).lean();
    expect(rows).toHaveLength(2);
    expect(String(rows[0].assignedToId)).toBe(String(ctx.committeeStudent.user._id));
    expect(String(rows[1].assignedToId)).toBe(String(ctx.committeeFaculty.user._id));

    await expect(
      TicketAssignment.updateOne({ _id: rows[0]._id }, { $set: { note: 'tampered' } })
    ).rejects.toMatchObject({ name: 'ImmutableRecordError', code: 'IMMUTABLE_RECORD', httpStatus: 409 });

    const stored = await TicketAssignment.findById(rows[0]._id).lean();
    expect(stored.note).toBe('First assignment.');
  });

  test('AC-6: priority PATCH validates the enum, skips duplicate audits on a no-op, audits before/after and rejects CLOSED', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    const initialPriority = (await Ticket.findById(ticket._id).lean()).priority;

    const invalid = await patchPriority(ctx.committeeFaculty, ticket._id, { priority: 'CRITICAL' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    for (const session of [ctx.student, ctx.committeeStudent, ctx.admin]) {
      const forbidden = await patchPriority(session, ticket._id, { priority: 'HIGH' });
      expect([session.user.role, forbidden.status]).toEqual([session.user.role, 403]);
      expect(forbidden.body.error.code).toBe('RBAC_FORBIDDEN');
    }

    const noop = await patchPriority(ctx.committeeFaculty, ticket._id, {
      priority: initialPriority,
    });
    expect(noop.status).toBe(200);
    expect(noop.body.data.priority).toBe(initialPriority);
    expect(
      await AuditLog.countDocuments({ action: 'TICKET_PRIORITY_CHANGED', targetId: ticket._id })
    ).toBe(0);

    const changed = await patchPriority(ctx.committeeFaculty, ticket._id, { priority: 'HIGH' });
    expect(changed.status).toBe(200);
    expect(changed.body.data.priority).toBe('HIGH');

    const auditRow = await AuditLog.findOne({
      action: 'TICKET_PRIORITY_CHANGED',
      targetId: ticket._id,
    }).lean();
    expect(auditRow).not.toBeNull();
    expect(auditRow.beforeState).toEqual({ priority: initialPriority });
    expect(auditRow.afterState).toMatchObject({ priority: 'HIGH' });
    expect(auditRow.afterState.subject).toBeUndefined();
    expect(auditRow.metadata).toMatchObject({
      fromPriority: initialPriority,
      toPriority: 'HIGH',
    });

    await forceTicketState(ticket._id, { status: 'CLOSED', closedAt: new Date() });
    const closed = await patchPriority(ctx.committeeFaculty, ticket._id, { priority: 'URGENT' });
    expect(closed.status).toBe(409);
    expect(closed.body.error.code).toBe('TICKET_CLOSED');
  });

  test('AC-7: actions.canAssign / canChangePriority are true only for faculty in scope and allowed states', async () => {
    const ctx = await seedAndLogin();

    const cases = [
      { status: 'OPEN', canAssign: true, canChangePriority: true },
      { status: 'UNDER_REVIEW', canAssign: true, canChangePriority: true },
      { status: 'ASSIGNED', canAssign: true, canChangePriority: true },
      { status: 'IN_PROGRESS', canAssign: true, canChangePriority: true },
      { status: 'WAITING_FOR_INFORMATION', canAssign: true, canChangePriority: true },
      { status: 'REOPENED', canAssign: true, canChangePriority: true },
      { status: 'RESOLVED', canAssign: false, canChangePriority: true },
      { status: 'CLOSED', canAssign: false, canChangePriority: false },
    ];

    for (const [index, row] of cases.entries()) {
      const ticket = await createTicketAs(ctx.student.user, {
        subject: `Actions matrix case ${index} for ${row.status}`,
        categoryId: ctx.generalCategory._id,
      });

      const patch = { status: row.status, currentAssigneeId: ctx.committeeStudent.user._id };
      if (row.status === 'RESOLVED') {
        patch.resolvedAt = new Date();
        patch.resolvedById = ctx.committeeFaculty.user._id;
        patch.resolutionSummary = 'Resolved for the actions matrix.';
      }
      if (row.status === 'CLOSED') patch.closedAt = new Date();
      await forceTicketState(ticket._id, patch);

      const facultyDetail = await getDetail(ctx.committeeFaculty, ticket._id);
      expect(facultyDetail.status).toBe(200);
      expect([
        row.status,
        facultyDetail.body.data.actions.canAssign,
        facultyDetail.body.data.actions.canChangePriority,
      ]).toEqual([row.status, row.canAssign, row.canChangePriority]);

      // A COMMITTEE_STUDENT in scope never gets assign/priority rights.
      const studentDetail = await getDetail(ctx.committeeStudent, ticket._id);
      expect(studentDetail.status).toBe(200);
      expect(studentDetail.body.data.actions.canAssign).toBe(false);
      expect(studentDetail.body.data.actions.canChangePriority).toBe(false);
    }

    // Faculty outside the ticket's committee cannot even read it.
    const outOfScope = await createTicketAs(ctx.student.user, {
      subject: 'Out of scope faculty actions case',
      categoryId: ctx.generalCategory._id,
    });
    const foreign = await getDetail(ctx.otherFaculty, outOfScope._id);
    expect(foreign.status).toBe(403);
    expect(foreign.body.error.code).toBe('RBAC_FORBIDDEN');
  });

  test('AC-8: history interleaves STATUS_CHANGE and ASSIGNMENT entries and masks assignee actors for COMMITTEE_STUDENT', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const first = await assignAs(ctx.committeeFaculty, ticket._id, {
      assignedToId: String(ctx.committeeStudent.user._id),
      note: 'Initial assignment.',
    });
    expect(first.status).toBe(200);

    const inProgress = await request(app)
      .post(`/api/v1/tickets/${ticket._id}/transitions`)
      .set('Authorization', auth(ctx.committeeFaculty))
      .send({ toStatus: 'IN_PROGRESS' });
    expect(inProgress.status).toBe(200);

    const second = await assignAs(ctx.committeeFaculty, ticket._id, {
      assignedToId: String(ctx.committeeFaculty.user._id),
      note: 'Escalated to faculty.',
    });
    expect(second.status).toBe(200);

    const history = await request(app)
      .get(`/api/v1/tickets/${ticket._id}/history`)
      .set('Authorization', auth(ctx.committeeFaculty));
    expect(history.status).toBe(200);
    // 1 initial OPEN row + ASSIGNED row + IN_PROGRESS row + 2 assignment rows.
    expect(history.body.meta.total).toBe(5);

    const types = history.body.data.map((entry) => entry.type);
    expect(types.filter((type) => type === 'STATUS_CHANGE')).toHaveLength(3);
    expect(types.filter((type) => type === 'ASSIGNMENT')).toHaveLength(2);

    const ats = history.body.data.map((entry) => new Date(entry.at).getTime());
    for (let i = 1; i < ats.length; i += 1) {
      expect(ats[i]).toBeGreaterThanOrEqual(ats[i - 1]);
    }

    const assignmentEntry = history.body.data.find((entry) => entry.type === 'ASSIGNMENT');
    expect(Object.keys(assignmentEntry).sort()).toEqual(
      ['actor', 'assignedTo', 'at', 'note', 'type'].sort()
    );
    expect(assignmentEntry.actor.id).toBe(String(ctx.committeeFaculty.user._id));
    expect(assignmentEntry.assignedTo.id).toBe(String(ctx.committeeStudent.user._id));

    // Pagination is applied to the merged timeline.
    const pageOne = await request(app)
      .get(`/api/v1/tickets/${ticket._id}/history?page=1&limit=2`)
      .set('Authorization', auth(ctx.committeeFaculty));
    const pageTwo = await request(app)
      .get(`/api/v1/tickets/${ticket._id}/history?page=2&limit=2`)
      .set('Authorization', auth(ctx.committeeFaculty));
    expect(pageOne.body.meta.total).toBe(5);
    expect(pageOne.body.data).toHaveLength(2);
    expect(pageTwo.body.data).toHaveLength(2);
    const serialized = [...pageOne.body.data, ...pageTwo.body.data].map((entry) =>
      JSON.stringify(entry)
    );
    expect(new Set(serialized).size).toBe(4);

    // D-19: COMMITTEE_STUDENT sees masked actors (no ids) in every entry type.
    const masked = await request(app)
      .get(`/api/v1/tickets/${ticket._id}/history`)
      .set('Authorization', auth(ctx.committeeStudent));
    expect(masked.status).toBe(200);
    expect(masked.body.data).toHaveLength(5);
    for (const entry of masked.body.data) {
      expect(entry.actor.id).toBeUndefined();
      expect(entry.actor.name).toEqual(expect.any(String));
      if (entry.type === 'ASSIGNMENT') {
        expect(entry.assignedTo.id).toBeUndefined();
        expect(entry.assignedTo.name).toEqual(expect.any(String));
      }
    }
  });
});
