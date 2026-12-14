/**
 * BE-04 — Admin user management integration tests.
 *
 * One test per acceptance criterion; the criterion id is part of the name.
 */
const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { loginAs } = require('../helpers/auth');
const { ROLES } = require('../../src/constants/roles');
const { User } = require('../../src/modules/users/user.model');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const catalog = require('../../src/modules/catalog');
const { loginLimiter } = require('../../src/modules/auth/auth.routes');
const app = require('../../src/app');

const TEMP_PASSWORD = 'TempPassw0rd!1';
const NEW_PASSWORD = 'N3wPassw0rd!45';
const UNKNOWN_OBJECT_ID = '676767676767676767676767';

async function resetLoginLimiter() {
  await loginLimiter.resetKey('127.0.0.1');
  await loginLimiter.resetKey('::ffff:127.0.0.1');
}

function adminSession() {
  return loginAs(ROLES.ADMIN, {}, app);
}

function createCommittee(code, name) {
  return catalog.upsertCommittee({ code, name });
}

function studentPayload(overrides = {}) {
  return {
    name: 'New Student',
    email: 'new.student@example.edu',
    temporaryPassword: TEMP_PASSWORD,
    role: ROLES.STUDENT,
    designation: 'Student',
    committeeIds: [],
    ...overrides,
  };
}

function createUserRequest(authHeader, payload) {
  return request(app).post('/api/v1/admin/users').set('Authorization', authHeader).send(payload);
}

function patchUserRequest(authHeader, userId, payload) {
  return request(app)
    .patch(`/api/v1/admin/users/${userId}`)
    .set('Authorization', authHeader)
    .send(payload);
}

describe('BE-04 admin user management', () => {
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

  test('AC-1: create returns 201 AdminUser with a hashed password, forced change and USER_CREATED audit', async () => {
    const admin = await adminSession();

    const response = await createUserRequest(admin.authHeader, studentPayload());

    expect(response.status).toBe(201);
    const dto = response.body.data;
    expect(dto).toEqual(
      expect.objectContaining({
        name: 'New Student',
        email: 'new.student@example.edu',
        role: ROLES.STUDENT,
        designation: 'Student',
        committeeIds: [],
        mustChangePassword: true,
        isActive: true,
      })
    );
    expect(dto.id).toEqual(expect.any(String));
    expect(dto.createdAt).toEqual(expect.any(String));
    expect(dto.passwordHash).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain(TEMP_PASSWORD);

    const stored = await User.findOne({ email: 'new.student@example.edu' })
      .select('+passwordHash')
      .lean();
    expect(stored.passwordHash).toEqual(expect.any(String));
    expect(stored.passwordHash).not.toBe(TEMP_PASSWORD);
    expect(stored.mustChangePassword).toBe(true);

    const auditRow = await AuditLog.findOne({ action: 'USER_CREATED' }).lean();
    expect(auditRow).toBeTruthy();
    expect(String(auditRow.targetId)).toBe(dto.id);
    expect(Object.keys(auditRow.afterState).sort()).toEqual([
      'committeeIds',
      'designation',
      'isActive',
      'role',
    ]);
    expect(JSON.stringify(auditRow)).not.toContain('passwordHash');
    expect(JSON.stringify(auditRow)).not.toContain(TEMP_PASSWORD);
  });

  test('AC-2: duplicate email is detected case-insensitively and returns 409 DUPLICATE_EMAIL', async () => {
    const admin = await adminSession();

    const first = await createUserRequest(admin.authHeader, studentPayload());
    expect(first.status).toBe(201);

    const duplicate = await createUserRequest(
      admin.authHeader,
      studentPayload({ email: 'NEW.STUDENT@Example.edu' })
    );

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('DUPLICATE_EMAIL');
  });

  test('AC-3: committee rules, temporary-password policy and name pattern are validated', async () => {
    const admin = await adminSession();
    const committee = await createCommittee('COMM_ACAD', 'Academic & Examination Committee');

    const missingCommittee = await createUserRequest(
      admin.authHeader,
      studentPayload({
        role: ROLES.COMMITTEE_FACULTY,
        designation: 'Professor',
        committeeIds: [],
      })
    );
    expect(missingCommittee.status).toBe(400);
    expect(missingCommittee.body.error.code).toBe('VALIDATION_ERROR');

    const unknownCommittee = await createUserRequest(
      admin.authHeader,
      studentPayload({
        role: ROLES.COMMITTEE_FACULTY,
        designation: 'Professor',
        committeeIds: [UNKNOWN_OBJECT_ID],
      })
    );
    expect(unknownCommittee.status).toBe(400);
    expect(unknownCommittee.body.error.code).toBe('VALIDATION_ERROR');

    const nonCommitteeWithCommittee = await createUserRequest(
      admin.authHeader,
      studentPayload({ committeeIds: [String(committee._id)] })
    );
    expect(nonCommitteeWithCommittee.status).toBe(400);
    expect(nonCommitteeWithCommittee.body.error.code).toBe('VALIDATION_ERROR');

    const weakPassword = await createUserRequest(
      admin.authHeader,
      studentPayload({ temporaryPassword: 'weakpass' })
    );
    expect(weakPassword.status).toBe(400);
    expect(weakPassword.body.error.code).toBe('VALIDATION_ERROR');

    const badName = await createUserRequest(admin.authHeader, studentPayload({ name: 'R2D2' }));
    expect(badName.status).toBe(400);
    expect(badName.body.error.code).toBe('VALIDATION_ERROR');

    const valid = await createUserRequest(
      admin.authHeader,
      studentPayload({
        name: 'Committee Student',
        email: 'committee.student@example.edu',
        role: ROLES.COMMITTEE_STUDENT,
        designation: 'Student Member',
        committeeIds: [String(committee._id)],
      })
    );
    expect(valid.status).toBe(201);
    expect(valid.body.data.committeeIds).toEqual([String(committee._id)]);
  });

  test('AC-4: PATCH rejects email, re-validates role/committee and audits USER_UPDATED with before/after', async () => {
    const admin = await adminSession();
    const committee = await createCommittee('COMM_GEN', 'General Grievance Committee');

    const created = await createUserRequest(
      admin.authHeader,
      studentPayload({ email: 'patch.me@example.edu' })
    );
    const userId = created.body.data.id;

    const emailAttempt = await patchUserRequest(admin.authHeader, userId, {
      email: 'other@example.edu',
    });
    expect(emailAttempt.status).toBe(400);
    expect(emailAttempt.body.error.code).toBe('VALIDATION_ERROR');

    const invalidRole = await patchUserRequest(admin.authHeader, userId, {
      role: ROLES.COMMITTEE_FACULTY,
    });
    expect(invalidRole.status).toBe(400);
    expect(invalidRole.body.error.code).toBe('VALIDATION_ERROR');

    const updated = await patchUserRequest(admin.authHeader, userId, {
      role: ROLES.COMMITTEE_FACULTY,
      designation: 'Professor',
      committeeIds: [String(committee._id)],
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data.role).toBe(ROLES.COMMITTEE_FACULTY);
    expect(updated.body.data.committeeIds).toEqual([String(committee._id)]);

    const auditRow = await AuditLog.findOne({
      action: 'USER_UPDATED',
      targetId: userId,
    }).lean();
    expect(auditRow).toBeTruthy();
    expect(auditRow.beforeState.role).toBe(ROLES.STUDENT);
    expect(auditRow.afterState.role).toBe(ROLES.COMMITTEE_FACULTY);
    expect(auditRow.afterState.committeeIds.map(String)).toEqual([String(committee._id)]);
  });

  test('AC-5: deactivation bumps tokenVersion and audits USER_DEACTIVATED, reactivation audits USER_REACTIVATED', async () => {
    const admin = await adminSession();
    const created = await createUserRequest(
      admin.authHeader,
      studentPayload({ email: 'toggle@example.edu' })
    );
    const userId = created.body.data.id;
    const before = await User.findById(userId).lean();

    const deactivated = await patchUserRequest(admin.authHeader, userId, { isActive: false });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.data.isActive).toBe(false);

    const afterDeactivate = await User.findById(userId).lean();
    expect(afterDeactivate.tokenVersion).toBe(before.tokenVersion + 1);
    expect(
      await AuditLog.findOne({ action: 'USER_DEACTIVATED', targetId: userId }).lean()
    ).toBeTruthy();

    const reactivated = await patchUserRequest(admin.authHeader, userId, { isActive: true });
    expect(reactivated.status).toBe(200);
    expect(reactivated.body.data.isActive).toBe(true);
    expect(
      await AuditLog.findOne({ action: 'USER_REACTIVATED', targetId: userId }).lean()
    ).toBeTruthy();
  });

  test('AC-6: self-deactivation and demoting the last active admin are rejected with 409', async () => {
    const admin = await adminSession();

    const selfDeactivate = await patchUserRequest(admin.authHeader, admin.user._id, {
      isActive: false,
    });
    expect(selfDeactivate.status).toBe(409);
    expect(selfDeactivate.body.error.code).toBe('USER_SELF_DEACTIVATION_FORBIDDEN');

    const demoteLastAdmin = await patchUserRequest(admin.authHeader, admin.user._id, {
      role: ROLES.STUDENT,
    });
    expect(demoteLastAdmin.status).toBe(409);
    expect(demoteLastAdmin.body.error.code).toBe('ADMIN_LAST_ACTIVE_PROTECTED');
  });

  test('AC-7: reset-password forces a change, bumps tokenVersion, audits and invalidates old tokens', async () => {
    const admin = await adminSession();
    const created = await createUserRequest(
      admin.authHeader,
      studentPayload({ email: 'reset.me@example.edu' })
    );
    const userId = created.body.data.id;

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'reset.me@example.edu', password: TEMP_PASSWORD });
    expect(login.status).toBe(200);
    const oldToken = login.body.data.accessToken;

    const beforeReset = await User.findById(userId).lean();

    const weakReset = await request(app)
      .post(`/api/v1/admin/users/${userId}/reset-password`)
      .set('Authorization', admin.authHeader)
      .send({ temporaryPassword: 'weak' });
    expect(weakReset.status).toBe(400);
    expect(weakReset.body.error.code).toBe('VALIDATION_ERROR');

    const reset = await request(app)
      .post(`/api/v1/admin/users/${userId}/reset-password`)
      .set('Authorization', admin.authHeader)
      .send({ temporaryPassword: NEW_PASSWORD });
    expect(reset.status).toBe(204);

    const afterReset = await User.findById(userId).lean();
    expect(afterReset.mustChangePassword).toBe(true);
    expect(afterReset.tokenVersion).toBe(beforeReset.tokenVersion + 1);
    expect(
      await AuditLog.findOne({ action: 'USER_PASSWORD_RESET', targetId: userId }).lean()
    ).toBeTruthy();

    const oldTokenReuse = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);
    expect(oldTokenReuse.status).toBe(401);
    expect(oldTokenReuse.body.error.code).toBe('AUTH_TOKEN_EXPIRED');

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'reset.me@example.edu', password: NEW_PASSWORD });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.data.user.mustChangePassword).toBe(true);
  });

  test('AC-8: list supports q/role/committeeId/isActive filters and pagination meta; non-admins get 403', async () => {
    const admin = await adminSession();
    const committee = await createCommittee('COMM_ACC', 'Accounts & Finance Committee');

    await createUserRequest(
      admin.authHeader,
      studentPayload({ name: 'Alpha Student', email: 'alpha@example.edu' })
    );
    await createUserRequest(
      admin.authHeader,
      studentPayload({ name: 'Beta Student', email: 'beta@example.edu' })
    );
    const committeeUser = await createUserRequest(
      admin.authHeader,
      studentPayload({
        name: 'Gamma Member',
        email: 'gamma@example.edu',
        role: ROLES.COMMITTEE_FACULTY,
        designation: 'Professor',
        committeeIds: [String(committee._id)],
      })
    );
    await patchUserRequest(admin.authHeader, committeeUser.body.data.id, { isActive: false });

    const all = await request(app)
      .get('/api/v1/admin/users?page=1&limit=2')
      .set('Authorization', admin.authHeader);
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(2);
    expect(all.body.meta).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });

    const byQuery = await request(app)
      .get('/api/v1/admin/users?q=ALPHA')
      .set('Authorization', admin.authHeader);
    expect(byQuery.status).toBe(200);
    expect(byQuery.body.data).toHaveLength(1);
    expect(byQuery.body.data[0].email).toBe('alpha@example.edu');

    const byRole = await request(app)
      .get(`/api/v1/admin/users?role=${ROLES.COMMITTEE_FACULTY}`)
      .set('Authorization', admin.authHeader);
    expect(byRole.status).toBe(200);
    expect(byRole.body.data.map((user) => user.email)).toEqual(['gamma@example.edu']);

    const byCommittee = await request(app)
      .get(`/api/v1/admin/users?committeeId=${committee._id}`)
      .set('Authorization', admin.authHeader);
    expect(byCommittee.status).toBe(200);
    expect(byCommittee.body.data).toHaveLength(1);

    const inactive = await request(app)
      .get('/api/v1/admin/users?isActive=false')
      .set('Authorization', admin.authHeader);
    expect(inactive.status).toBe(200);
    expect(inactive.body.data.map((user) => user.email)).toEqual(['gamma@example.edu']);

    const active = await request(app)
      .get('/api/v1/admin/users?isActive=true')
      .set('Authorization', admin.authHeader);
    expect(active.status).toBe(200);
    expect(active.body.meta.total).toBe(3);

    const student = await loginAs(ROLES.STUDENT, {}, app);
    const forbidden = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', student.authHeader);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('RBAC_FORBIDDEN');
  });

  test('AC-9: a created user can log in but is blocked by the password gate until changing it', async () => {
    const admin = await adminSession();
    const committee = await createCommittee('COMM_RAG', 'Anti-Ragging Committee');

    const created = await createUserRequest(
      admin.authHeader,
      studentPayload({
        email: 'gated@example.edu',
        role: ROLES.COMMITTEE_STUDENT,
        designation: 'Student Member',
        committeeIds: [String(committee._id)],
      })
    );
    expect(created.status).toBe(201);

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'gated@example.edu', password: TEMP_PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body.data.user.mustChangePassword).toBe(true);

    const gated = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${login.body.data.accessToken}`);
    expect(gated.status).toBe(403);
    expect(gated.body.error.code).toBe('AUTH_PASSWORD_CHANGE_REQUIRED');

    const changed = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${login.body.data.accessToken}`)
      .send({ currentPassword: TEMP_PASSWORD, newPassword: NEW_PASSWORD });
    expect(changed.status).toBe(200);

    const afterChange = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${changed.body.data.accessToken}`);
    expect(afterChange.status).toBe(403);
    expect(afterChange.body.error.code).toBe('RBAC_FORBIDDEN');
  });
});
