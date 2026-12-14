/**
 * BE-11 integration tests: messages & internal-note isolation.
 *
 * Every acceptance criterion has at least one test prefixed with its AC id.
 * Ticket states that the FSM cannot reach quickly are forced directly in the
 * DB; message operations always go through the real HTTP endpoints.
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
const { TicketMessage } = require('../../src/modules/conversations/ticketMessage.model');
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

async function seedAndLogin() {
  await runSeed(SEED_ENV);
  const general = await catalog.findCommitteeByCode('COMM_GEN');
  const academic = await catalog.findCommitteeByCode('COMM_ACAD');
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
  const otherCommitteeStudent = await loginAs(
    ROLES.COMMITTEE_STUDENT,
    { committeeIds: [academic._id] },
    app
  );
  const admin = await loginAs(ROLES.ADMIN, {}, app);

  return {
    general,
    academic,
    generalCategory,
    student,
    otherStudent,
    committeeStudent,
    committeeFaculty,
    otherCommitteeStudent,
    admin,
  };
}

async function forceTicketState(ticketId, patch) {
  await Ticket.updateOne({ _id: ticketId }, { $set: patch });
  return Ticket.findById(ticketId).exec();
}

function postMessage(session, ticketId, body) {
  return request(app)
    .post(`/api/v1/tickets/${ticketId}/messages`)
    .set('Authorization', session.authHeader)
    .send(body);
}

function getMessages(session, ticketId, query = '') {
  return request(app)
    .get(`/api/v1/tickets/${ticketId}/messages${query}`)
    .set('Authorization', session.authHeader);
}

function assign(session, ticketId, assignedToId) {
  return request(app)
    .post(`/api/v1/tickets/${ticketId}/assignments`)
    .set('Authorization', session.authHeader)
    .send({ assignedToId: String(assignedToId) });
}

async function createMessageRow(ticket, sender, body, isInternal) {
  return TicketMessage.create({
    ticketId: ticket._id,
    senderId: sender.user._id,
    senderRole: sender.user.role,
    body,
    isInternal,
  });
}

describe('BE-11 messages & internal-note isolation', () => {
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

  test('AC-1: complainant posts public only; internal is 403 INTERNAL_NOTE_FORBIDDEN and never listed', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const publicMessage = await postMessage(ctx.student, ticket._id, {
      body: '  Please review my marks.  ',
    });
    expect(publicMessage.status).toBe(201);
    expect(publicMessage.body.success).toBe(true);
    expect(publicMessage.body.data.message).toMatchObject({
      ticketId: String(ticket._id),
      body: 'Please review my marks.',
      isInternal: false,
      isComplainant: true,
    });
    expect(publicMessage.body.data.message.sender).toEqual({
      id: String(ctx.student.user._id),
      name: ctx.student.user.name,
      designation: ctx.student.user.designation,
      role: ROLES.STUDENT,
    });
    expect(publicMessage.body.data.ticketStatus).toBe('OPEN');

    const internalAttempt = await postMessage(ctx.student, ticket._id, {
      body: 'Complainant internal attempt',
      isInternal: true,
    });
    expect(internalAttempt.status).toBe(403);
    expect(internalAttempt.body.error.code).toBe('INTERNAL_NOTE_FORBIDDEN');

    const facultyInternal = await postMessage(ctx.committeeFaculty, ticket._id, {
      body: 'Internal note from the committee.',
      isInternal: true,
    });
    expect(facultyInternal.status).toBe(201);
    expect(facultyInternal.body.data.message.isInternal).toBe(true);
    expect(facultyInternal.body.data.message.isComplainant).toBe(false);

    // Extra internal row seeded straight into the collection.
    await createMessageRow(ticket, ctx.committeeFaculty, 'Seeded internal note.', true);
    expect(
      await TicketMessage.countDocuments({ ticketId: ticket._id, isInternal: true })
    ).toBe(2);

    // The complainant read must filter `isInternal:false` at the query level.
    const findSpy = jest.spyOn(TicketMessage, 'find');
    const studentList = await getMessages(ctx.student, ticket._id);
    const usedFilter = findSpy.mock.calls[0][0];
    findSpy.mockRestore();

    expect(usedFilter).toMatchObject({ ticketId: ticket._id, isInternal: false });
    expect(studentList.status).toBe(200);
    expect(studentList.body.data).toHaveLength(1);
    expect(studentList.body.data[0].body).toBe('Please review my marks.');
    expect(JSON.stringify(studentList.body)).not.toContain('Internal note');

    const facultyList = await getMessages(ctx.committeeFaculty, ticket._id);
    expect(facultyList.status).toBe(200);
    expect(facultyList.body.data).toHaveLength(3);
    expect(facultyList.body.data.filter((message) => message.isInternal)).toHaveLength(2);
  });

  test('AC-2: faculty post public+internal; committee student internal always, public only as assignee', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    // Unassigned ticket: faculty may do both.
    expect(
      (await postMessage(ctx.committeeFaculty, ticket._id, { body: 'Faculty public reply.' })).status
    ).toBe(201);
    expect(
      (
        await postMessage(ctx.committeeFaculty, ticket._id, {
          body: 'Faculty internal note.',
          isInternal: true,
        })
      ).status
    ).toBe(201);

    // Unassigned ticket: committee student may write internal notes...
    expect(
      (
        await postMessage(ctx.committeeStudent, ticket._id, {
          body: 'Student member internal note.',
          isInternal: true,
        })
      ).status
    ).toBe(201);

    // ...but not public replies until assigned.
    const notAssignee = await postMessage(ctx.committeeStudent, ticket._id, {
      body: 'Premature public reply.',
    });
    expect(notAssignee.status).toBe(403);
    expect(notAssignee.body.error.code).toBe('RBAC_FORBIDDEN');

    const assigned = await assign(ctx.committeeFaculty, ticket._id, ctx.committeeStudent.user._id);
    expect(assigned.status).toBe(200);

    const asAssignee = await postMessage(ctx.committeeStudent, ticket._id, {
      body: 'Public reply as assignee.',
    });
    expect(asAssignee.status).toBe(201);
    expect(asAssignee.body.data.message.isInternal).toBe(false);
  });

  test('AC-3: ADMIN and out-of-scope committee are 403; a CLOSED ticket is 409 TICKET_CLOSED', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const adminPost = await postMessage(ctx.admin, ticket._id, { body: 'Admin attempt.' });
    expect(adminPost.status).toBe(403);
    expect(adminPost.body.error.code).toBe('RBAC_FORBIDDEN');
    const adminGet = await getMessages(ctx.admin, ticket._id);
    expect(adminGet.status).toBe(403);
    expect(adminGet.body.error.code).toBe('RBAC_FORBIDDEN');

    const otherCommittee = await postMessage(ctx.otherCommitteeStudent, ticket._id, {
      body: 'Out-of-scope internal note.',
      isInternal: true,
    });
    expect(otherCommittee.status).toBe(403);
    expect(otherCommittee.body.error.code).toBe('RBAC_FORBIDDEN');

    await forceTicketState(ticket._id, { status: 'CLOSED', closedAt: new Date() });

    for (const session of [ctx.student, ctx.committeeFaculty]) {
      const closed = await postMessage(session, ticket._id, {
        body: `Message on a closed ticket by ${session.user.role}.`,
      });
      expect([session.user.role, closed.status]).toEqual([session.user.role, 409]);
      expect(closed.body.error.code).toBe('TICKET_CLOSED');
    }

    // Reading the thread of a closed ticket is still allowed.
    expect((await getMessages(ctx.student, ticket._id)).status).toBe(200);
  });

  test('AC-4: body is trimmed 1–4000 chars and isInternal defaults to false', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const invalidBodies = [
      {},
      { body: '' },
      { body: '   ' },
      { body: 'x'.repeat(4001) },
      { body: 'Valid text', isInternal: 'yes' },
    ];
    for (const body of invalidBodies) {
      const response = await postMessage(ctx.student, ticket._id, body);
      expect([JSON.stringify(body), response.status]).toEqual([JSON.stringify(body), 400]);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
    expect(await TicketMessage.countDocuments({ ticketId: ticket._id })).toBe(0);

    const trimmed = await postMessage(ctx.student, ticket._id, { body: '  trimmed body  ' });
    expect(trimmed.status).toBe(201);
    expect(trimmed.body.data.message.body).toBe('trimmed body');
    expect(trimmed.body.data.message.isInternal).toBe(false);

    const maxLength = await postMessage(ctx.student, ticket._id, { body: 'y'.repeat(4000) });
    expect(maxLength.status).toBe(201);

    const explicitInternal = await postMessage(ctx.committeeFaculty, ticket._id, {
      body: 'Explicit internal note.',
      isInternal: true,
    });
    expect(explicitInternal.status).toBe(201);
    expect(explicitInternal.body.data.message.isInternal).toBe(true);
  });

  test('AC-5: complainant public reply on WAITING_FOR_INFORMATION resumes it with a history row', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(ticket._id, { status: 'WAITING_FOR_INFORMATION' });

    const response = await postMessage(ctx.student, ticket._id, {
      body: 'Here is the document you asked for.',
    });
    expect(response.status).toBe(201);
    expect(response.body.data.ticketStatus).toBe('IN_PROGRESS');

    const stored = await Ticket.findById(ticket._id).lean();
    expect(stored.status).toBe('IN_PROGRESS');

    const historyRow = await TicketStatusHistory.findOne({
      ticketId: ticket._id,
      fromStatus: 'WAITING_FOR_INFORMATION',
      toStatus: 'IN_PROGRESS',
    }).lean();
    expect(historyRow).not.toBeNull();
    expect(String(historyRow.changedById)).toBe(String(ctx.student.user._id));
    expect(historyRow.changedByRole).toBe(ROLES.STUDENT);

    // Internal notes never auto-resume, even on WAITING_FOR_INFORMATION.
    const waitingAgain = await createTicketAs(ctx.student.user, {
      subject: 'Second waiting ticket for internal note',
      categoryId: ctx.generalCategory._id,
    });
    await forceTicketState(waitingAgain._id, { status: 'WAITING_FOR_INFORMATION' });

    const internal = await postMessage(ctx.committeeFaculty, waitingAgain._id, {
      body: 'Internal note while waiting.',
      isInternal: true,
    });
    expect(internal.status).toBe(201);
    expect(internal.body.data.ticketStatus).toBe('WAITING_FOR_INFORMATION');
    expect((await Ticket.findById(waitingAgain._id).lean()).status).toBe(
      'WAITING_FOR_INFORMATION'
    );
  });

  test('AC-6: list is ascending and paginated; committee-student senders are masked with isComplainant flags', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    expect((await postMessage(ctx.student, ticket._id, { body: 'First public.' })).status).toBe(201);
    expect(
      (
        await postMessage(ctx.committeeFaculty, ticket._id, {
          body: 'First internal.',
          isInternal: true,
        })
      ).status
    ).toBe(201);
    expect((await postMessage(ctx.student, ticket._id, { body: 'Second public.' })).status).toBe(
      201
    );
    expect(
      (await postMessage(ctx.committeeFaculty, ticket._id, { body: 'Second faculty public.' }))
        .status
    ).toBe(201);

    const stored = await TicketMessage.find({ ticketId: ticket._id })
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    const expectedIds = stored.map((message) => String(message._id));

    const full = await getMessages(ctx.committeeFaculty, ticket._id, '?limit=50');
    expect(full.status).toBe(200);
    expect(full.body.data.map((message) => message.id)).toEqual(expectedIds);
    expect(full.body.meta).toEqual({ page: 1, limit: 50, total: 4, totalPages: 1 });

    const page1 = await getMessages(ctx.committeeFaculty, ticket._id, '?page=1&limit=2');
    const page2 = await getMessages(ctx.committeeFaculty, ticket._id, '?page=2&limit=2');
    expect(page1.body.meta).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });
    expect([...page1.body.data, ...page2.body.data].map((message) => message.id)).toEqual(
      expectedIds
    );

    const overLimit = await getMessages(ctx.committeeFaculty, ticket._id, '?limit=51');
    expect(overLimit.status).toBe(400);
    expect(overLimit.body.error.code).toBe('VALIDATION_ERROR');

    const masked = await getMessages(ctx.committeeStudent, ticket._id, '?limit=50');
    expect(masked.status).toBe(200);
    for (const message of masked.body.data) {
      expect(message.sender.id).toBeUndefined();
      expect(message.sender).toEqual({
        name: expect.any(String),
        designation: expect.any(String),
        role: expect.any(String),
      });
    }
    const complainantMessages = masked.body.data.filter(
      (message) => message.sender.role === ROLES.STUDENT
    );
    expect(complainantMessages).toHaveLength(2);
    for (const message of complainantMessages) {
      expect(message.isComplainant).toBe(true);
    }
    for (const message of masked.body.data.filter(
      (message) => message.sender.role === ROLES.COMMITTEE_FACULTY
    )) {
      expect(message.isComplainant).toBe(false);
    }

    // Faculty viewers get the sender id.
    for (const message of full.body.data) {
      expect(message.sender.id).toEqual(expect.any(String));
    }
  });

  test('AC-7: no update/delete route exists and the model rejects updates with IMMUTABLE_RECORD', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    const created = await postMessage(ctx.student, ticket._id, { body: 'Append-only message.' });
    expect(created.status).toBe(201);
    const messageId = created.body.data.message.id;

    const patchRoute = await request(app)
      .patch(`/api/v1/tickets/${ticket._id}/messages/${messageId}`)
      .set('Authorization', ctx.student.authHeader)
      .send({ body: 'Edited.' });
    expect(patchRoute.status).toBe(404);
    expect(patchRoute.body.error.code).toBe('ROUTE_NOT_FOUND');

    const deleteRoute = await request(app)
      .delete(`/api/v1/tickets/${ticket._id}/messages/${messageId}`)
      .set('Authorization', ctx.student.authHeader);
    expect(deleteRoute.status).toBe(404);
    expect(deleteRoute.body.error.code).toBe('ROUTE_NOT_FOUND');

    await expect(
      TicketMessage.updateOne({ _id: messageId }, { $set: { body: 'Hacked.' } })
    ).rejects.toMatchObject({ code: 'IMMUTABLE_RECORD' });
    await expect(TicketMessage.findOneAndDelete({ _id: messageId })).rejects.toMatchObject({
      code: 'IMMUTABLE_RECORD',
    });

    const stored = await TicketMessage.findById(messageId).lean();
    expect(stored.body).toBe('Append-only message.');
  });

  test('AC-8: MESSAGE_POSTED audits ids/flags only and the message bumps lastActivityAt', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    const oldActivity = new Date('2026-01-01T00:00:00.000Z');
    await forceTicketState(ticket._id, { lastActivityAt: oldActivity });

    const body = 'Sensitive free text that must never reach the audit log.';
    const created = await postMessage(ctx.student, ticket._id, { body });
    expect(created.status).toBe(201);

    const stored = await Ticket.findById(ticket._id).lean();
    expect(new Date(stored.lastActivityAt).getTime()).toBeGreaterThan(oldActivity.getTime());

    const auditRow = await AuditLog.findOne({
      action: 'MESSAGE_POSTED',
      targetId: ticket._id,
    }).lean();
    expect(auditRow).not.toBeNull();
    expect(auditRow.actorRole).toBe(ROLES.STUDENT);
    expect(String(auditRow.actorId)).toBe(String(ctx.student.user._id));
    expect(auditRow.metadata).toEqual({
      messageId: created.body.data.message.id,
      isInternal: false,
    });
    expect(JSON.stringify(auditRow)).not.toContain('Sensitive free text');
    expect(auditRow.beforeState).toBeNull();
    expect(auditRow.afterState).toBeNull();

    const internal = await postMessage(ctx.committeeFaculty, ticket._id, {
      body: 'Internal audit fixture.',
      isInternal: true,
    });
    expect(internal.status).toBe(201);
    const internalAudit = await AuditLog.findOne({
      action: 'MESSAGE_POSTED',
      targetId: ticket._id,
      'metadata.messageId': internal.body.data.message.id,
    }).lean();
    expect(internalAudit.metadata).toEqual({
      messageId: internal.body.data.message.id,
      isInternal: true,
    });
  });
});
