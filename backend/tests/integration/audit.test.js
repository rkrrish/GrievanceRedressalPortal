const mongoose = require('mongoose');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const audit = require('../../src/modules/audit');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const { AUDIT_ACTIONS } = require('../../src/constants/auditActions');
const { ROLES } = require('../../src/constants/roles');

describe('BE-01 audit module', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  test('AC-1: record() persists a document with whitelisted before/after state only', async () => {
    const actorId = new mongoose.Types.ObjectId();
    const targetId = new mongoose.Types.ObjectId();
    const assigneeId = new mongoose.Types.ObjectId();

    await audit.record({
      actor: { id: actorId, role: ROLES.ADMIN },
      action: AUDIT_ACTIONS.TICKET_STATUS_CHANGED,
      targetType: 'TICKET',
      targetId,
      before: {
        status: 'OPEN',
        priority: 'HIGH',
        subject: 'Confidential subject that must not be stored',
        description: 'Confidential description',
        body: 'Confidential body',
        passwordHash: '$2b$12$super-secret-hash',
      },
      after: {
        status: 'ASSIGNED',
        currentAssigneeId: assigneeId,
        subject: 'Another confidential subject',
        body: 'Another confidential body',
      },
      metadata: { messageId: new mongoose.Types.ObjectId() },
      req: {
        ip: '203.0.113.7',
        headers: { 'user-agent': 'jest-agent/1.0' },
      },
    });

    const stored = await AuditLog.findOne({
      action: AUDIT_ACTIONS.TICKET_STATUS_CHANGED,
    }).lean();

    expect(stored).not.toBeNull();
    expect(stored.actorId.toString()).toBe(actorId.toString());
    expect(stored.actorRole).toBe(ROLES.ADMIN);
    expect(stored.targetId.toString()).toBe(targetId.toString());
    expect(stored.beforeState).toEqual({ status: 'OPEN', priority: 'HIGH' });
    expect(stored.afterState).toEqual({
      status: 'ASSIGNED',
      currentAssigneeId: assigneeId,
    });
    expect(stored.metadata.messageId).toBeDefined();
    expect(stored.ipAddress).toBe('203.0.113.7');
    expect(stored.userAgent).toBe('jest-agent/1.0');

    for (const forbidden of ['passwordHash', 'subject', 'description', 'body']) {
      expect(stored.beforeState).not.toHaveProperty(forbidden);
      expect(stored.afterState).not.toHaveProperty(forbidden);
    }
  });

  test('AC-1: USER and CATEGORY state whitelists exclude secrets and free text', async () => {
    await audit.record({
      action: AUDIT_ACTIONS.USER_UPDATED,
      targetType: 'USER',
      targetId: new mongoose.Types.ObjectId(),
      before: {
        role: 'STUDENT',
        designation: 'Student',
        isActive: true,
        passwordHash: '$2b$12$super-secret-hash',
        name: 'Secret Name',
        email: 'secret@example.com',
      },
      after: {
        role: 'FACULTY_STAFF',
        designation: 'Assistant Professor',
        isActive: false,
        committeeIds: [new mongoose.Types.ObjectId()],
        passwordHash: '$2b$12$another-secret-hash',
      },
    });

    await audit.record({
      action: AUDIT_ACTIONS.CATEGORY_UPDATED,
      targetType: 'CATEGORY',
      targetId: new mongoose.Types.ObjectId(),
      before: {
        name: 'Academic',
        defaultPriority: 'HIGH',
        isActive: true,
        description: 'Free text that must not be stored',
      },
    });

    const [userLog, categoryLog] = await AuditLog.find().sort({ _id: 1 }).lean();

    expect(userLog.beforeState).toEqual({
      role: 'STUDENT',
      designation: 'Student',
      isActive: true,
    });
    expect(userLog.afterState).toEqual({
      role: 'FACULTY_STAFF',
      designation: 'Assistant Professor',
      isActive: false,
      committeeIds: [expect.any(mongoose.Types.ObjectId)],
    });
    expect(JSON.stringify(userLog)).not.toContain('secret-hash');
    expect(JSON.stringify(userLog)).not.toContain('Secret Name');

    expect(categoryLog.beforeState).toEqual({
      name: 'Academic',
      defaultPriority: 'HIGH',
      isActive: true,
    });
    expect(categoryLog.afterState).toBeNull();
    expect(JSON.stringify(categoryLog)).not.toContain('Free text');
  });

  test('AC-2: record() throws for an unknown action and writes nothing', async () => {
    await expect(
      audit.record({
        action: 'USER_DELETED_NOT_IN_CATALOGUE',
        targetType: 'USER',
        targetId: new mongoose.Types.ObjectId(),
      })
    ).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
      message: expect.stringContaining('Unknown audit action'),
    });

    expect(await AuditLog.countDocuments()).toBe(0);
  });

  test('AC-2: record() throws for an unknown targetType and writes nothing', async () => {
    await expect(
      audit.record({
        action: AUDIT_ACTIONS.USER_UPDATED,
        targetType: 'NOT_A_TARGET',
        targetId: new mongoose.Types.ObjectId(),
      })
    ).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
      message: expect.stringContaining('Unknown audit targetType'),
    });

    expect(await AuditLog.countDocuments()).toBe(0);
  });

  test('AC-5: a null actor is persisted as actorRole SYSTEM', async () => {
    await audit.record({
      actor: null,
      actorRole: ROLES.ADMIN,
      action: AUDIT_ACTIONS.TICKET_AUTO_CLOSED,
      targetType: 'TICKET',
      targetId: new mongoose.Types.ObjectId(),
      before: { status: 'RESOLVED', subject: 'must not be stored' },
      after: { status: 'CLOSED' },
    });

    const stored = await AuditLog.findOne({
      action: AUDIT_ACTIONS.TICKET_AUTO_CLOSED,
    }).lean();

    expect(stored.actorId).toBeNull();
    expect(stored.actorRole).toBe('SYSTEM');
    expect(stored.beforeState).toEqual({ status: 'RESOLVED' });
    expect(stored.afterState).toEqual({ status: 'CLOSED' });
  });

  test('AC-6: indexes are declared exactly once with no duplicate declarations', () => {
    const specs = AuditLog.schema.indexes().map(([fields]) => fields);

    const matching = (expected) =>
      specs.filter(
        (spec) =>
          Object.keys(spec).length === Object.keys(expected).length &&
          Object.entries(expected).every(([key, value]) => spec[key] === value)
      );

    expect(specs).toHaveLength(4);
    expect(matching({ createdAt: -1 })).toHaveLength(1);
    expect(matching({ action: 1, createdAt: -1 })).toHaveLength(1);
    expect(matching({ actorId: 1 })).toHaveLength(1);
    expect(matching({ targetId: 1 })).toHaveLength(1);

    // D-07: action is covered by the compound index, never also field-level.
    expect(AuditLog.schema.path('action').options.index).not.toBe(true);
  });

  test('query() filters, sorts newest-first and paginates', async () => {
    await audit.record({
      action: AUDIT_ACTIONS.USER_CREATED,
      targetType: 'USER',
      targetId: new mongoose.Types.ObjectId(),
    });
    await audit.record({
      action: AUDIT_ACTIONS.USER_CREATED,
      targetType: 'USER',
      targetId: new mongoose.Types.ObjectId(),
    });
    await audit.record({
      action: AUDIT_ACTIONS.USER_UPDATED,
      targetType: 'USER',
      targetId: new mongoose.Types.ObjectId(),
    });

    const result = await audit.query({ action: AUDIT_ACTIONS.USER_CREATED }, { page: 1, limit: 1 });

    expect(result.total).toBe(2);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].action).toBe(AUDIT_ACTIONS.USER_CREATED);
  });

  test('streamForExport() yields at most the requested cap', async () => {
    for (let index = 0; index < 3; index += 1) {
      await audit.record({
        action: AUDIT_ACTIONS.AUTH_LOGOUT,
        targetType: 'AUTH',
      });
    }

    const rows = [];
    for await (const row of audit.streamForExport({}, 2)) {
      rows.push(row);
    }

    expect(rows).toHaveLength(2);
  });
});
