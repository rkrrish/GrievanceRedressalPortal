const mongoose = require('mongoose');
const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { loginAs } = require('../helpers/auth');
const { createTicketAs } = require('../helpers/tickets');
const app = require('../../src/app');
const { ROLES } = require('../../src/constants/roles');
const { TICKET_STATUS_VALUES } = require('../../src/constants/ticketStatus');
const catalog = require('../../src/modules/catalog');
const tickets = require('../../src/modules/tickets');
const autoClose = require('../../src/modules/tickets/ticket.autoClose');
const { Ticket } = require('../../src/modules/tickets/ticket.model');
const { TicketStatusHistory } = require('../../src/modules/tickets/ticketStatusHistory.model');
const { Counter } = require('../../src/modules/tickets/counter.model');
const { Category } = require('../../src/modules/catalog/category.model');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const { runSeed } = require('../../src/scripts/seedInit');
const { loginLimiter } = require('../../src/modules/auth/auth.routes');

const SEED_ENV = Object.freeze({
  MONGO_URI: process.env.MONGO_URI,
  ADMIN_FULL_NAME: 'System Administrator',
  ADMIN_EMAIL: 'admin@resolve-with-0.edu',
  ADMIN_INITIAL_PASSWORD: 'ChangeMe@1234',
});

const VALID_SUBJECT = 'Broken laboratory equipment';
const VALID_DESCRIPTION =
  'The oscilloscope in the electronics lab has been broken for two weeks and blocks our project work.';

async function seedDatabase() {
  return runSeed(SEED_ENV);
}

async function categoryByName(name) {
  const category = await catalog.findCategoryByName(name);
  if (!category) throw new Error(`Category ${name} was not seeded.`);
  return category;
}

async function committeeByCode(code) {
  const committee = await catalog.findCommitteeByCode(code);
  if (!committee) throw new Error(`Committee ${code} was not seeded.`);
  return committee;
}

async function resetLoginLimiter() {
  await loginLimiter.resetKey('127.0.0.1');
  await loginLimiter.resetKey('::ffff:127.0.0.1');
}

function auth(token) {
  return token.authHeader;
}

describe('BE-06 grievance submission & complainant views', () => {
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

  test('AC-1: POST /tickets creates an OPEN ticket with derived committee, D-15 priority and GRV number', async () => {
    await seedDatabase();
    const student = await loginAs(ROLES.STUDENT, {}, app);
    const general = await categoryByName('General');
    const acad = await categoryByName('Academic/Exam');
    const ragging = await categoryByName('Ragging');
    const otherCommittee = await committeeByCode('COMM_ACAD');

    const created = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', auth(student))
      .send({
        subject: VALID_SUBJECT,
        description: VALID_DESCRIPTION,
        categoryId: String(general._id),
        priority: 'HIGH',
        // Client-supplied committeeId must be ignored (derived from category).
        committeeId: String(otherCommittee._id),
      });

    expect(created.status).toBe(201);
    expect(created.body.success).toBe(true);

    const detail = created.body.data;
    const year = new Date().getUTCFullYear();

    expect(detail).toMatchObject({
      ticketNumber: `GRV-${year}-00001`,
      subject: VALID_SUBJECT,
      description: VALID_DESCRIPTION,
      status: 'OPEN',
      priority: 'HIGH',
      category: { id: String(general._id), name: 'General' },
      committee: { id: String(general.committeeId), code: 'COMM_GEN' },
      assignee: null,
      resolution: null,
      closedAt: null,
      reopenCount: 0,
      feedback: null,
      attachments: [],
    });
    expect(detail.committee.id).not.toBe(String(otherCommittee._id));
    expect(detail.id).toEqual(expect.any(String));
    expect(detail.createdAt).toEqual(expect.any(String));
    expect(detail.lastActivityAt).toEqual(expect.any(String));
    expect(detail.complainant).toBeUndefined();
    expect(detail.actions).toMatchObject({
      allowedTransitions: [],
      canAssign: false,
      canChangePriority: false,
      canPostPublicReply: true,
      canPostInternalNote: false,
      canUploadAttachment: true,
      canSubmitFeedback: false,
    });

    // D-15: omitted priority ⇒ category default.
    const academic = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', auth(student))
      .send({
        subject: 'Missing internal exam marks',
        description: 'My internal assessment marks are missing from the portal since last month.',
        categoryId: String(acad._id),
      });
    expect(academic.status).toBe(201);
    expect(academic.body.data.priority).toBe('MEDIUM');

    // D-15: a lower priority is silently raised to the category default.
    const raggingTicket = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', auth(student))
      .send({
        subject: 'Urgent safety concern on campus',
        description: 'A group of seniors is threatening first-year students near the hostel gate.',
        categoryId: String(ragging._id),
        priority: 'LOW',
      });
    expect(raggingTicket.status).toBe(201);
    expect(raggingTicket.body.data.priority).toBe('URGENT');
  });

  test('AC-2: 20 concurrent creates yield 20 unique ticket numbers', async () => {
    await seedDatabase();
    const student = await loginAs(ROLES.STUDENT, {}, app);
    const general = await categoryByName('General');

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_unused, index) =>
        request(app)
          .post('/api/v1/tickets')
          .set('Authorization', auth(student))
          .send({
            subject: `Concurrent grievance number ${index + 1}`,
            description: `Description for concurrent grievance number ${index + 1} long enough.`,
            categoryId: String(general._id),
          })
      )
    );

    for (const response of responses) {
      expect(response.status).toBe(201);
    }

    const numbers = responses.map((response) => response.body.data.ticketNumber);
    expect(new Set(numbers).size).toBe(20);
    for (const number of numbers) {
      expect(number).toMatch(/^GRV-\d{4}-\d{5,}$/);
    }

    const stored = await Ticket.find({ requesterId: student.user._id }).lean();
    expect(stored).toHaveLength(20);
    expect(new Set(stored.map((ticket) => ticket.ticketNumber)).size).toBe(20);

    const counter = await Counter.findById(`ticket_${new Date().getUTCFullYear()}`).lean();
    expect(counter.seq).toBeGreaterThanOrEqual(20);
  });

  test('AC-3: creation writes the initial history row and a D-18-redacted TICKET_CREATED audit', async () => {
    await seedDatabase();
    const student = await loginAs(ROLES.STUDENT, {}, app);
    const general = await categoryByName('General');

    const created = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', auth(student))
      .send({
        subject: VALID_SUBJECT,
        description: VALID_DESCRIPTION,
        categoryId: String(general._id),
      });

    expect(created.status).toBe(201);
    const ticketId = created.body.data.id;

    const history = await TicketStatusHistory.find({ ticketId }).lean();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      fromStatus: null,
      toStatus: 'OPEN',
      changedById: student.user._id,
      changedByRole: ROLES.STUDENT,
      reason: null,
    });

    const auditRow = await AuditLog.findOne({ action: 'TICKET_CREATED' }).lean();
    expect(auditRow).not.toBeNull();
    expect(auditRow.targetType).toBe('TICKET');
    expect(String(auditRow.targetId)).toBe(ticketId);
    expect(auditRow.actorRole).toBe(ROLES.STUDENT);
    expect(auditRow.afterState).toMatchObject({
      status: 'OPEN',
      priority: 'MEDIUM',
      categoryId: general._id,
      committeeId: general.committeeId,
    });

    // D-18: free text must never reach the audit collection.
    expect(auditRow.afterState.subject).toBeUndefined();
    expect(auditRow.afterState.description).toBeUndefined();
    expect(JSON.stringify(auditRow)).not.toContain(VALID_SUBJECT);
    expect(JSON.stringify(auditRow)).not.toContain('oscilloscope');
  });

  test('AC-4: create validation enforces spec 03 §3.5, inactive categories and role restrictions', async () => {
    await seedDatabase();
    const student = await loginAs(ROLES.STUDENT, {}, app);
    const faculty = await loginAs(ROLES.FACULTY_STAFF, {}, app);
    const committeeStudent = await loginAs(ROLES.COMMITTEE_STUDENT, { committeeIds: [] }, app);
    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const general = await categoryByName('General');

    const shortSubject = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', auth(student))
      .send({
        subject: 'Too short',
        description: VALID_DESCRIPTION,
        categoryId: String(general._id),
      });
    expect(shortSubject.status).toBe(400);
    expect(shortSubject.body.error.code).toBe('VALIDATION_ERROR');
    expect(shortSubject.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'subject' })])
    );

    const shortDescription = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', auth(student))
      .send({
        subject: VALID_SUBJECT,
        description: 'Short text only.',
        categoryId: String(general._id),
      });
    expect(shortDescription.status).toBe(400);
    expect(shortDescription.body.error.code).toBe('VALIDATION_ERROR');
    expect(shortDescription.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'description' })])
    );

    const malformedCategory = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', auth(student))
      .send({
        subject: VALID_SUBJECT,
        description: VALID_DESCRIPTION,
        categoryId: 'not-an-object-id',
      });
    expect(malformedCategory.status).toBe(400);
    expect(malformedCategory.body.error.code).toBe('VALIDATION_ERROR');

    const unknownCategory = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', auth(student))
      .send({
        subject: VALID_SUBJECT,
        description: VALID_DESCRIPTION,
        categoryId: String(new mongoose.Types.ObjectId()),
      });
    expect(unknownCategory.status).toBe(404);
    expect(unknownCategory.body.error.code).toBe('RESOURCE_NOT_FOUND');

    await Category.updateOne({ _id: general._id }, { $set: { isActive: false } });

    const inactiveCategory = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', auth(student))
      .send({
        subject: VALID_SUBJECT,
        description: VALID_DESCRIPTION,
        categoryId: String(general._id),
      });
    expect(inactiveCategory.status).toBe(400);
    expect(inactiveCategory.body.error.code).toBe('CATEGORY_INACTIVE');

    // FACULTY_STAFF is a complainant role and may submit.
    const facultyCreated = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', auth(faculty))
      .send({
        subject: VALID_SUBJECT,
        description: VALID_DESCRIPTION,
        categoryId: String((await categoryByName('Academic/Exam'))._id),
      });
    expect(facultyCreated.status).toBe(201);

    for (const denied of [committeeStudent, admin]) {
      const forbidden = await request(app)
        .post('/api/v1/tickets')
        .set('Authorization', auth(denied))
        .send({
          subject: VALID_SUBJECT,
          description: VALID_DESCRIPTION,
          categoryId: String((await categoryByName('Academic/Exam'))._id),
        });
      expect(forbidden.status).toBe(403);
      expect(forbidden.body.error.code).toBe('RBAC_FORBIDDEN');
    }
  });

  test('AC-5: GET /tickets is own-scope only, supports scope/status/priority/category/pagination and sorts by lastActivityAt', async () => {
    await seedDatabase();
    const studentA = await loginAs(ROLES.STUDENT, {}, app);
    const studentB = await loginAs(ROLES.STUDENT, {}, app);

    const general = await categoryByName('General');
    const ragging = await categoryByName('Ragging');
    const academic = await categoryByName('Academic/Exam');

    const now = Date.now();
    const oldest = await createTicketAs(studentA.user, {
      subject: 'Oldest grievance in the fixture',
      categoryId: general._id,
    });
    const newest = await createTicketAs(studentA.user, {
      subject: 'Newest grievance in the fixture',
      categoryId: ragging._id,
    });
    const middle = await createTicketAs(studentA.user, {
      subject: 'Middle grievance in the fixture',
      categoryId: academic._id,
    });
    const otherStudentTicket = await createTicketAs(studentB.user, {
      subject: 'Another student grievance fixture',
      categoryId: general._id,
    });

    await Ticket.updateOne(
      { _id: oldest._id },
      { $set: { lastActivityAt: new Date(now - 3 * 60 * 60 * 1000) } }
    );
    await Ticket.updateOne(
      { _id: newest._id },
      { $set: { lastActivityAt: new Date(now - 1 * 60 * 60 * 1000) } }
    );
    await Ticket.updateOne(
      { _id: middle._id },
      { $set: { lastActivityAt: new Date(now - 2 * 60 * 60 * 1000) } }
    );

    const all = await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', auth(studentA));

    expect(all.status).toBe(200);
    expect(all.body.meta).toMatchObject({ page: 1, limit: 20, total: 3, totalPages: 1 });
    expect(all.body.data).toHaveLength(3);
    expect(all.body.data.map((item) => item.id)).toEqual([
      String(newest._id),
      String(middle._id),
      String(oldest._id),
    ]);
    expect(all.body.data.map((item) => item.id)).not.toContain(String(otherStudentTicket._id));

    for (const item of all.body.data) {
      expect(Object.keys(item).sort()).toEqual(
        [
          'assignee',
          'category',
          'committee',
          'createdAt',
          'id',
          'lastActivityAt',
          'priority',
          'status',
          'subject',
          'ticketNumber',
          'updatedAt',
        ].sort()
      );
      expect(item.complainant).toBeUndefined();
      expect(item.description).toBeUndefined();
      expect(item.category).toEqual(expect.objectContaining({ id: expect.any(String), name: expect.any(String) }));
      expect(item.committee).toEqual(
        expect.objectContaining({ id: expect.any(String), code: expect.any(String), name: expect.any(String) })
      );
    }

    // scope=active includes everything not RESOLVED/CLOSED.
    const active = await request(app)
      .get('/api/v1/tickets?scope=active')
      .set('Authorization', auth(studentA));
    expect(active.body.meta.total).toBe(3);

    await Ticket.updateOne(
      { _id: oldest._id },
      { $set: { status: 'RESOLVED', resolvedAt: new Date() } }
    );

    const resolvedScope = await request(app)
      .get('/api/v1/tickets?scope=resolved')
      .set('Authorization', auth(studentA));
    expect(resolvedScope.status).toBe(200);
    expect(resolvedScope.body.meta.total).toBe(1);
    expect(resolvedScope.body.data[0].id).toBe(String(oldest._id));

    const activeAfter = await request(app)
      .get('/api/v1/tickets?scope=active')
      .set('Authorization', auth(studentA));
    expect(activeAfter.body.meta.total).toBe(2);

    const byStatus = await request(app)
      .get('/api/v1/tickets?status=RESOLVED')
      .set('Authorization', auth(studentA));
    expect(byStatus.body.meta.total).toBe(1);

    const byPriority = await request(app)
      .get('/api/v1/tickets?priority=URGENT')
      .set('Authorization', auth(studentA));
    expect(byPriority.body.meta.total).toBe(1);
    expect(byPriority.body.data[0].id).toBe(String(newest._id));

    const byCategory = await request(app)
      .get(`/api/v1/tickets?categoryId=${academic._id}`)
      .set('Authorization', auth(studentA));
    expect(byCategory.body.meta.total).toBe(1);
    expect(byCategory.body.data[0].id).toBe(String(middle._id));

    const paginated = await request(app)
      .get('/api/v1/tickets?page=2&limit=2')
      .set('Authorization', auth(studentA));
    expect(paginated.body.meta).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(paginated.body.data).toHaveLength(1);

    const invalidStatus = await request(app)
      .get('/api/v1/tickets?status=NOT_A_STATUS')
      .set('Authorization', auth(studentA));
    expect(invalidStatus.status).toBe(400);
    expect(invalidStatus.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('AC-6: GET /tickets/:id enforces ownership and returns the detail DTO with actions', async () => {
    await seedDatabase();
    const studentA = await loginAs(ROLES.STUDENT, {}, app);
    const studentB = await loginAs(ROLES.STUDENT, {}, app);
    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const committeeStudent = await loginAs(ROLES.COMMITTEE_STUDENT, { committeeIds: [] }, app);

    const ownTicket = await createTicketAs(studentA.user, {
      subject: 'Owned grievance detail fixture',
      categoryName: 'Accounts',
    });
    const otherTicket = await createTicketAs(studentB.user, {
      subject: 'Another owner detail fixture',
    });

    const own = await request(app)
      .get(`/api/v1/tickets/${ownTicket._id}`)
      .set('Authorization', auth(studentA));

    expect(own.status).toBe(200);
    expect(own.body.data).toMatchObject({
      id: String(ownTicket._id),
      ticketNumber: ownTicket.ticketNumber,
      description: expect.any(String),
      attachments: [],
      resolution: null,
      closedAt: null,
      reopenCount: 0,
      feedback: null,
    });
    expect(own.body.data.actions).toMatchObject({
      allowedTransitions: [],
      canAssign: false,
      canChangePriority: false,
      canPostPublicReply: true,
      canPostInternalNote: false,
      canUploadAttachment: true,
      canSubmitFeedback: false,
    });
    expect(own.body.data.complainant).toBeUndefined();

    const foreign = await request(app)
      .get(`/api/v1/tickets/${ownTicket._id}`)
      .set('Authorization', auth(studentB));
    expect(foreign.status).toBe(403);
    expect(foreign.body.error.code).toBe('RBAC_FORBIDDEN');

    const unknown = await request(app)
      .get(`/api/v1/tickets/${new mongoose.Types.ObjectId()}`)
      .set('Authorization', auth(studentA));
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('RESOURCE_NOT_FOUND');

    const malformed = await request(app)
      .get('/api/v1/tickets/not-an-object-id')
      .set('Authorization', auth(studentA));
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');

    // BE-07 extends these scopes; BE-06 must never leak the detail to them.
    for (const unsupported of [admin, committeeStudent]) {
      const denied = await request(app)
        .get(`/api/v1/tickets/${String(otherTicket._id)}`)
        .set('Authorization', auth(unsupported));
      expect(denied.status).toBe(403);
      expect(denied.body.error.code).toBe('RBAC_FORBIDDEN');
    }
  });

  test('AC-7: GET /tickets/summary returns zero-filled own-ticket counts', async () => {
    await seedDatabase();
    const studentA = await loginAs(ROLES.STUDENT, {}, app);
    const studentB = await loginAs(ROLES.STUDENT, {}, app);

    const openOne = await createTicketAs(studentA.user, {
      subject: 'First open grievance fixture',
    });
    await createTicketAs(studentA.user, { subject: 'Second open grievance fixture' });
    const resolvedOne = await createTicketAs(studentA.user, {
      subject: 'Resolved grievance fixture',
    });
    await createTicketAs(studentB.user, { subject: 'Other student summary fixture' });

    await Ticket.updateOne(
      { _id: resolvedOne._id },
      { $set: { status: 'RESOLVED', resolvedAt: new Date() } }
    );
    await Ticket.updateOne(
      { _id: openOne._id },
      { $set: { currentAssigneeId: studentA.user._id } }
    );

    const summary = await request(app)
      .get('/api/v1/tickets/summary')
      .set('Authorization', auth(studentA));

    expect(summary.status).toBe(200);
    expect(summary.body.data.total).toBe(3);
    expect(Object.keys(summary.body.data.byStatus).sort()).toEqual([...TICKET_STATUS_VALUES].sort());

    const expected = {};
    for (const status of TICKET_STATUS_VALUES) expected[status] = 0;
    expected.OPEN = 2;
    expected.RESOLVED = 1;
    expect(summary.body.data.byStatus).toEqual(expected);

    // `unassigned` = OPEN/UNDER_REVIEW/REOPENED with no assignee.
    expect(summary.body.data.unassigned).toBe(1);

    const other = await request(app)
      .get('/api/v1/tickets/summary')
      .set('Authorization', auth(studentB));
    expect(other.body.data.total).toBe(1);
    expect(other.body.data.byStatus.OPEN).toBe(1);
  });

  test('AC-8: tickets/index.js exposes router + autoCloseExpired and list/detail/summary invoke the hook', async () => {
    await seedDatabase();
    const student = await loginAs(ROLES.STUDENT, {}, app);
    const ticket = await createTicketAs(student.user, {
      subject: 'Auto-close hook fixture',
    });

    expect(typeof tickets.router).toBe('function');
    expect(typeof tickets.autoCloseExpired).toBe('function');
    expect(await tickets.autoCloseExpired({})).toBe(0);

    const spy = jest.spyOn(autoClose, 'autoCloseExpired').mockResolvedValue(0);
    try {
      await tickets.list(student.user, {}, { skip: 0, limit: 20 });
      await tickets.getById(student.user, String(ticket._id));
      await tickets.summary(student.user);
      expect(spy).toHaveBeenCalledTimes(3);
    } finally {
      spy.mockRestore();
    }
  });

  test('AC-9: indexes follow spec 02 without duplicates (D-07) and history is append-only (D-08)', async () => {
    await seedDatabase();

    const ticketIndexes = Ticket.schema.indexes();
    const ticketNumberEntries = ticketIndexes.filter(
      ([fields]) => Object.keys(fields).length === 1 && fields.ticketNumber === 1
    );
    expect(ticketNumberEntries).toHaveLength(1);
    expect(ticketNumberEntries[0][1].unique).toBe(true);

    const compoundKeys = ticketIndexes.map(([fields]) => JSON.stringify(fields));
    expect(compoundKeys).toEqual(
      expect.arrayContaining([
        JSON.stringify({ requesterId: 1, status: 1, createdAt: -1 }),
        JSON.stringify({ committeeId: 1, status: 1, priority: -1, createdAt: -1 }),
        JSON.stringify({ currentAssigneeId: 1, status: 1, createdAt: -1 }),
      ])
    );

    const historyIndexes = TicketStatusHistory.schema.indexes();
    const historyKeys = historyIndexes.map(([fields]) => JSON.stringify(fields));
    expect(historyKeys).toContain(JSON.stringify({ ticketId: 1 }));
    expect(historyKeys).toContain(JSON.stringify({ ticketId: 1, createdAt: 1 }));
    expect(Counter.schema.indexes()).toHaveLength(0);

    const student = await loginAs(ROLES.STUDENT, {}, app);
    const ticket = await createTicketAs(student.user, { subject: 'Append-only history fixture' });
    const history = await TicketStatusHistory.findOne({ ticketId: ticket._id });

    await expect(
      TicketStatusHistory.updateOne({ _id: history._id }, { $set: { reason: 'tampered' } })
    ).rejects.toMatchObject({ code: 'IMMUTABLE_RECORD', status: 409 });
    await expect(TicketStatusHistory.deleteOne({ _id: history._id })).rejects.toMatchObject({
      code: 'IMMUTABLE_RECORD',
      status: 409,
    });

    // Tickets themselves stay mutable (D-08).
    await expect(
      Ticket.updateOne({ _id: ticket._id }, { $set: { priority: 'HIGH' } })
    ).resolves.toMatchObject({ acknowledged: true });

    const reloaded = await Ticket.findById(ticket._id).lean();
    expect(reloaded.priority).toBe('HIGH');
  });
});
