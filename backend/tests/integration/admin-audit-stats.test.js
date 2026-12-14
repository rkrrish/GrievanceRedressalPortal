/**
 * BE-13 — Admin audit-log query/export & system stats integration tests.
 *
 * One test per acceptance criterion; the criterion id is part of the name.
 */
const mongoose = require('mongoose');
const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { createTestUser, loginAs } = require('../helpers/auth');
const { createTicketAs } = require('../helpers/tickets');
const { ROLES } = require('../../src/constants/roles');
const {
  TICKET_STATUS_VALUES,
  TICKET_PRIORITIES,
} = require('../../src/constants/ticketStatus');
const audit = require('../../src/modules/audit');
const catalog = require('../../src/modules/catalog');
const conversations = require('../../src/modules/conversations');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const { Ticket } = require('../../src/modules/tickets/ticket.model');
const { loginLimiter } = require('../../src/modules/auth/auth.routes');
const app = require('../../src/app');

const ADMIN_AUDIT_URL = '/api/v1/admin/audit-logs';
const ADMIN_EXPORT_URL = '/api/v1/admin/audit-logs/export';
const ADMIN_STATS_URL = '/api/v1/admin/stats';

async function resetLoginLimiter() {
  await loginLimiter.resetKey('127.0.0.1');
  await loginLimiter.resetKey('::ffff:127.0.0.1');
}

const COMMITTEES = [
  ['COMM_ACAD', 'Academic & Examination Committee'],
  ['COMM_GEN', 'General Grievance Committee'],
  ['COMM_RAG', 'Anti-Ragging Committee'],
  ['COMM_ACC', 'Accounts & Finance Committee'],
];

async function seedCatalog() {
  const committees = {};
  for (const [code, name] of COMMITTEES) {
    committees[code] = await catalog.upsertCommittee({ code, name });
  }
  await catalog.upsertCategory({
    name: 'General',
    committeeId: committees.COMM_GEN._id,
    defaultPriority: TICKET_PRIORITIES.MEDIUM,
  });
  await catalog.upsertCategory({
    name: 'Ragging',
    committeeId: committees.COMM_RAG._id,
    defaultPriority: TICKET_PRIORITIES.URGENT,
  });
  return committees;
}

function collectKeys(value, keys = new Set()) {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
    return keys;
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      keys.add(key);
      collectKeys(nested, keys);
    }
  }
  return keys;
}

describe('BE-13 admin audit-log query/export & stats', () => {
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

  test('AC-1: list filters combine, from/to are inclusive, newest first and actor is {id,name,role}', async () => {
    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const targetId = new mongoose.Types.ObjectId();

    const t1 = new Date('2026-01-01T10:00:00.000Z');
    const t2 = new Date('2026-01-02T10:00:00.000Z');
    const t3 = new Date('2026-01-03T10:00:00.000Z');

    await AuditLog.insertMany([
      {
        actorId: admin.user._id,
        actorRole: ROLES.ADMIN,
        action: 'USER_UPDATED',
        targetType: 'USER',
        targetId,
        beforeState: { role: 'STUDENT' },
        afterState: { role: 'FACULTY_STAFF' },
        createdAt: t1,
      },
      {
        actorId: admin.user._id,
        actorRole: ROLES.ADMIN,
        action: 'USER_UPDATED',
        targetType: 'CATEGORY',
        targetId,
        createdAt: t2,
      },
      {
        actorId: admin.user._id,
        actorRole: ROLES.ADMIN,
        action: 'USER_CREATED',
        targetType: 'USER',
        targetId,
        createdAt: t3,
      },
    ]);

    // Newest first + pagination.
    const paged = await request(app)
      .get(`${ADMIN_AUDIT_URL}?action=USER_UPDATED&page=1&limit=1`)
      .set('Authorization', admin.authHeader);

    expect(paged.status).toBe(200);
    expect(paged.body.meta).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 });
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.data[0].targetType).toBe('CATEGORY');
    expect(paged.body.data[0].createdAt).toBe(t2.toISOString());

    // from/to are inclusive bounds.
    const bounded = await request(app)
      .get(`${ADMIN_AUDIT_URL}?from=${encodeURIComponent(t2.toISOString())}&to=${encodeURIComponent(
        t2.toISOString()
      )}`)
      .set('Authorization', admin.authHeader);

    expect(bounded.status).toBe(200);
    expect(bounded.body.meta.total).toBe(1);
    expect(bounded.body.data[0].targetType).toBe('CATEGORY');

    // Combined filters + populated actor DTO.
    const combined = await request(app)
      .get(
        `${ADMIN_AUDIT_URL}?action=USER_CREATED&targetType=USER&actorId=${admin.user._id}`
      )
      .set('Authorization', admin.authHeader);

    expect(combined.status).toBe(200);
    expect(combined.body.meta.total).toBe(1);
    expect(combined.body.data[0].createdAt).toBe(t3.toISOString());
    expect(combined.body.data[0].actor).toEqual({
      id: String(admin.user._id),
      name: admin.user.name,
      role: ROLES.ADMIN,
    });
    expect(combined.body.data[0].id).toEqual(expect.any(String));
    expect(combined.body.data[0].targetId).toBe(String(targetId));
  });

  test('AC-2: export honours the list filters, is capped and follows the D-21 CSV rules', async () => {
    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const base = {
      actorId: admin.user._id,
      actorRole: ROLES.ADMIN,
      targetType: 'USER',
      targetId: new mongoose.Types.ObjectId(),
    };

    await AuditLog.insertMany([
      {
        ...base,
        action: 'USER_UPDATED',
        metadata: { note: 'a,b' },
        ipAddress: '=HYPERLINK("http://evil")',
      },
      { ...base, action: 'USER_CREATED', ipAddress: '203.0.113.9' },
    ]);

    const csv = await request(app)
      .get(`${ADMIN_EXPORT_URL}?action=USER_UPDATED`)
      .set('Authorization', admin.authHeader);

    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/^text\/csv/);
    expect(csv.headers['content-disposition']).toMatch(
      /^attachment; filename="audit-logs-\d{8}-\d{4}\.csv"$/
    );
    expect(csv.headers['x-export-truncated']).toBeUndefined();
    expect(csv.text.startsWith('\uFEFF')).toBe(true);
    // Formula-injection guard is applied to the cell start.
    expect(csv.text).toContain('"\'=HYPERLINK(""http://evil"")"');
    // RFC-4180 quoting for the metadata JSON.
    expect(csv.text).toContain('""note"":""a,b""');

    const json = await request(app)
      .get(`${ADMIN_EXPORT_URL}?format=json&action=USER_UPDATED`)
      .set('Authorization', admin.authHeader);

    expect(json.status).toBe(200);
    expect(json.headers['content-type']).toMatch(/^application\/json/);
    expect(Array.isArray(json.body)).toBe(true);
    expect(json.body).toHaveLength(1);
    expect(json.body[0]).toEqual(
      expect.objectContaining({
        action: 'USER_UPDATED',
        actorRole: ROLES.ADMIN,
        actor: { id: String(admin.user._id), name: admin.user.name, role: ROLES.ADMIN },
      })
    );

    // Cap/truncation logic (the HTTP endpoint uses the 10,000-row default).
    await AuditLog.insertMany(
      [1, 2, 3].map(() => ({ ...base, action: 'USER_UPDATED' }))
    );
    const truncated = await audit.exportLogs({ action: 'USER_UPDATED' }, { cap: 2 });
    expect(truncated.rowCount).toBe(2);
    expect(truncated.truncated).toBe(true);

    const untruncated = await audit.exportLogs({ action: 'USER_UPDATED' });
    expect(untruncated.rowCount).toBe(4);
    expect(untruncated.truncated).toBe(false);
  });

  test('AC-3: /admin/stats returns the zero-filled AdminStats shape with committee and user aggregates', async () => {
    const committees = await seedCatalog();
    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const studentA = await createTestUser({ role: ROLES.STUDENT });
    const studentB = await createTestUser({ role: ROLES.STUDENT });
    await createTestUser({ role: ROLES.FACULTY_STAFF, isActive: false });

    const generalA = await createTicketAs(studentA, { categoryName: 'General' });
    const generalB = await createTicketAs(studentB, { categoryName: 'General' });
    await createTicketAs(studentA, { categoryName: 'Ragging' });

    await Ticket.updateOne(
      { _id: generalA._id },
      { $set: { status: 'RESOLVED', priority: TICKET_PRIORITIES.HIGH } }
    );
    await Ticket.updateOne(
      { _id: generalB._id },
      { $set: { status: 'CLOSED', priority: TICKET_PRIORITIES.LOW } }
    );

    const response = await request(app)
      .get(ADMIN_STATS_URL)
      .set('Authorization', admin.authHeader);

    expect(response.status).toBe(200);
    const stats = response.body.data;

    expect(stats.tickets.total).toBe(3);
    expect(Object.keys(stats.tickets.byStatus).sort()).toEqual(
      [...TICKET_STATUS_VALUES].sort()
    );
    expect(stats.tickets.byStatus).toEqual({
      OPEN: 1,
      UNDER_REVIEW: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      WAITING_FOR_INFORMATION: 0,
      RESOLVED: 1,
      CLOSED: 1,
      REOPENED: 0,
    });
    expect(stats.tickets.byPriority).toEqual({
      LOW: 1,
      MEDIUM: 0,
      HIGH: 1,
      URGENT: 1,
    });

    expect(stats.tickets.byCommittee).toHaveLength(4);
    const byCode = Object.fromEntries(
      stats.tickets.byCommittee.map((committee) => [committee.code, committee])
    );
    expect(byCode.COMM_GEN).toEqual({
      committeeId: String(committees.COMM_GEN._id),
      code: 'COMM_GEN',
      name: 'General Grievance Committee',
      count: 2,
    });
    expect(byCode.COMM_RAG.count).toBe(1);
    expect(byCode.COMM_ACAD.count).toBe(0);
    expect(byCode.COMM_ACC.count).toBe(0);

    expect(stats.users.active).toBe(3); // admin + two students
    expect(stats.users.inactive).toBe(1);
    expect(stats.users.byRole).toEqual({
      STUDENT: 2,
      FACULTY_STAFF: 1,
      COMMITTEE_STUDENT: 0,
      COMMITTEE_FACULTY: 0,
      ADMIN: 1,
    });
  });

  test('AC-4: every non-admin role gets 403 RBAC_FORBIDDEN on all three endpoints', async () => {
    const roles = [
      ROLES.STUDENT,
      ROLES.FACULTY_STAFF,
      ROLES.COMMITTEE_STUDENT,
      ROLES.COMMITTEE_FACULTY,
    ];
    const endpoints = [ADMIN_AUDIT_URL, ADMIN_EXPORT_URL, ADMIN_STATS_URL];

    for (const role of roles) {
      const session = await loginAs(role, {}, app);
      for (const endpoint of endpoints) {
        const response = await request(app)
          .get(endpoint)
          .set('Authorization', session.authHeader);
        expect(response.status).toBe(403);
        expect(response.body.error.code).toBe('RBAC_FORBIDDEN');
      }
    }
  });

  test('AC-5: rows produced by a scripted scenario never contain subject/description/body/passwordHash', async () => {
    await seedCatalog();
    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const student = await createTestUser({ role: ROLES.STUDENT, name: 'Scan Student' });

    const subject = 'Unique audit scan subject 7f3a';
    const description =
      'Unique audit scan description 7f3a, long enough to pass the ticket validation rules.';
    const messageBody = 'Unique message body 7f3a';

    const ticket = await createTicketAs(student, {
      subject,
      description,
      categoryName: 'General',
    });
    await conversations.postMessage(student, ticket._id, { body: messageBody });

    await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', admin.authHeader)
      .send({
        name: 'Audited User',
        email: 'audited.user@example.edu',
        temporaryPassword: 'TempPassw0rd!9',
        role: ROLES.STUDENT,
        designation: 'Student',
        committeeIds: [],
      });

    const rows = await AuditLog.find().lean();
    expect(rows.length).toBeGreaterThanOrEqual(4);

    const serialized = JSON.stringify(rows);
    for (const secret of [subject, description, messageBody, 'passwordHash']) {
      expect(serialized).not.toContain(secret);
    }

    const keys = collectKeys(rows);
    for (const forbidden of ['subject', 'description', 'body', 'passwordHash']) {
      expect(keys.has(forbidden)).toBe(false);
    }

    // The same guarantee holds through the admin list endpoint.
    const listed = await request(app)
      .get(`${ADMIN_AUDIT_URL}?limit=50`)
      .set('Authorization', admin.authHeader);
    expect(listed.status).toBe(200);
    expect(listed.body.meta.total).toBe(rows.length);
    const listedSerialized = JSON.stringify(listed.body.data);
    for (const secret of [subject, description, messageBody, 'passwordHash']) {
      expect(listedSerialized).not.toContain(secret);
    }
  });

  test('AC-6: exporting never mutates or appends audit rows', async () => {
    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const base = {
      actorId: admin.user._id,
      actorRole: ROLES.ADMIN,
      targetType: 'USER',
      targetId: new mongoose.Types.ObjectId(),
    };
    await AuditLog.insertMany([
      { ...base, action: 'USER_CREATED' },
      { ...base, action: 'USER_UPDATED' },
    ]);

    const before = await AuditLog.find().sort({ _id: 1 }).lean();

    const csv = await request(app)
      .get(ADMIN_EXPORT_URL)
      .set('Authorization', admin.authHeader);
    const json = await request(app)
      .get(`${ADMIN_EXPORT_URL}?format=json`)
      .set('Authorization', admin.authHeader);

    expect(csv.status).toBe(200);
    expect(json.status).toBe(200);

    const after = await AuditLog.find().sort({ _id: 1 }).lean();
    expect(after).toEqual(before);
  });

  test('contract: audit logs are read-only (PUT/PATCH/DELETE return 404 ROUTE_NOT_FOUND)', async () => {
    const admin = await loginAs(ROLES.ADMIN, {}, app);

    for (const method of ['put', 'patch', 'delete']) {
      const response = await request(app)
        [method](ADMIN_AUDIT_URL)
        .set('Authorization', admin.authHeader);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
    }
  });

  test('contract: unknown filter values and export formats are 400 VALIDATION_ERROR', async () => {
    const admin = await loginAs(ROLES.ADMIN, {}, app);

    const badAction = await request(app)
      .get(`${ADMIN_AUDIT_URL}?action=NOT_AN_ACTION`)
      .set('Authorization', admin.authHeader);
    expect(badAction.status).toBe(400);
    expect(badAction.body.error.code).toBe('VALIDATION_ERROR');

    const badFormat = await request(app)
      .get(`${ADMIN_EXPORT_URL}?format=xml`)
      .set('Authorization', admin.authHeader);
    expect(badFormat.status).toBe(400);
    expect(badFormat.body.error.code).toBe('VALIDATION_ERROR');
  });
});
