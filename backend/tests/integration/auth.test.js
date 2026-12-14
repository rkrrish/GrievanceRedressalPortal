const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { createTestUser, loginAs, DEFAULT_PASSWORD } = require('../helpers/auth');
const { ok } = require('../../src/shared/response');
const { ROLES } = require('../../src/constants/roles');
const { User } = require('../../src/modules/users/user.model');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const { authenticate, requireRole } = require('../../src/modules/auth');
const { loginLimiter } = require('../../src/modules/auth/auth.routes');
const env = require('../../src/config/env');
const baseApp = require('../../src/app');

// Dummy protected routes used only to prove middleware behaviour (AC-5/AC-8/AC-10).
const extraRouter = express.Router();
extraRouter.get('/protected', authenticate, (req, res) =>
  ok(res, {
    id: req.user.id,
    role: req.user.role,
    committeeIds: (req.user.committeeIds || []).map(String),
  })
);
extraRouter.get('/admin-only', authenticate, requireRole(ROLES.ADMIN), (_req, res) =>
  ok(res, { ok: true })
);

const app = baseApp.createApp({ extraRouter });

const NEW_PASSWORD = 'N3wPassw0rd!45';
const UNKNOWN_EMAIL = 'nobody@example.edu';

async function resetLoginLimiter() {
  // Supertest connects over loopback; cover IPv4 and IPv4-mapped-IPv6 forms.
  await loginLimiter.resetKey('127.0.0.1');
  await loginLimiter.resetKey('::ffff:127.0.0.1');
}

describe('BE-03 auth, session & profile', () => {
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

  test('AC-1: valid login returns an HS256 token, expiry from env and updates lastLoginAt', async () => {
    const user = await createTestUser({ role: ROLES.STUDENT });

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: DEFAULT_PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.expiresIn).toBe(8 * 60 * 60);
    expect(response.body.data.user).toEqual(
      expect.objectContaining({
        id: String(user._id),
        email: user.email,
        role: ROLES.STUDENT,
        mustChangePassword: false,
        committeeIds: [],
      })
    );

    const decoded = jwt.verify(response.body.data.accessToken, env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
    expect(decoded.sub).toBe(String(user._id));
    expect(decoded.role).toBe(ROLES.STUDENT);
    expect(decoded.tokenVersion).toBe(user.tokenVersion);
    expect(jwt.decode(response.body.data.accessToken, { complete: true }).header.alg).toBe(
      'HS256'
    );

    const stored = await User.findById(user._id).lean();
    expect(stored.lastLoginAt).toBeInstanceOf(Date);
    expect(stored.lastLoginAt.getTime()).toBeGreaterThan(0);
    expect(response.body.data.user.lastLoginAt).toBe(stored.lastLoginAt.toISOString());
  });

  test('AC-2: unknown email and wrong password are identical; deactivated users get 403', async () => {
    const user = await createTestUser({ role: ROLES.STUDENT });

    const unknown = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: DEFAULT_PASSWORD });
    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: 'Wr0ngPassword!' });

    expect(unknown.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(unknown.body.error).toMatchObject({
      code: 'AUTH_INVALID_CREDENTIALS',
      message: wrongPassword.body.error.message,
    });
    expect(wrongPassword.body.error.code).toBe('AUTH_INVALID_CREDENTIALS');

    await User.updateOne({ _id: user._id }, { $set: { isActive: false } });
    const deactivated = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: DEFAULT_PASSWORD });

    expect(deactivated.status).toBe(403);
    expect(deactivated.body.error.code).toBe('AUTH_ACCOUNT_DEACTIVATED');
  });

  test('AC-3: the 11th login attempt inside the window returns 429', async () => {
    for (let attempt = 1; attempt <= 10; attempt += 1) {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: UNKNOWN_EMAIL, password: 'Wr0ngPassword!' });
      expect(response.status).toBe(401);
    }

    const eleventh = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: 'Wr0ngPassword!' });

    expect(eleventh.status).toBe(429);
    expect(eleventh.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  test('AC-4: missing/malformed headers and invalid/expired/stale tokens map to auth codes', async () => {
    const { user, token } = await loginAs(ROLES.STUDENT, {}, app);

    const missing = await request(app).get('/api/v1/auth/me');
    const malformed = await request(app).get('/api/v1/auth/me').set('Authorization', 'Token abc');

    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('AUTH_TOKEN_MISSING');
    expect(malformed.status).toBe(401);
    expect(malformed.body.error.code).toBe('AUTH_TOKEN_MISSING');

    const badSignature = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}x`);
    expect(badSignature.status).toBe(401);
    expect(badSignature.body.error.code).toBe('AUTH_TOKEN_EXPIRED');

    const expiredToken = jwt.sign(
      { role: user.role, tokenVersion: user.tokenVersion },
      env.JWT_SECRET,
      { algorithm: 'HS256', subject: String(user._id), expiresIn: '-1s' }
    );
    const expired = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expired.status).toBe(401);
    expect(expired.body.error.code).toBe('AUTH_TOKEN_EXPIRED');

    await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
    const stale = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(stale.status).toBe(401);
    expect(stale.body.error.code).toBe('AUTH_TOKEN_EXPIRED');
  });

  test('AC-5: mustChangePassword blocks other routes but allows me/change-password/logout', async () => {
    const { token } = await loginAs(ROLES.STUDENT, { mustChangePassword: true }, app);

    const protectedRoute = await request(app)
      .get('/api/v1/__test__/protected')
      .set('Authorization', `Bearer ${token}`);
    expect(protectedRoute.status).toBe(403);
    expect(protectedRoute.body.error.code).toBe('AUTH_PASSWORD_CHANGE_REQUIRED');

    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.mustChangePassword).toBe(true);

    const changePassword = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Wr0ngPassword!', newPassword: NEW_PASSWORD });
    expect(changePassword.status).toBe(400);
    expect(changePassword.body.error.code).toBe('AUTH_CURRENT_PASSWORD_INCORRECT');

    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logout.status).toBe(204);
  });

  test('AC-6: change-password rejects wrong/weak/same passwords and rotates the token', async () => {
    const { token } = await loginAs(ROLES.STUDENT, {}, app);

    const wrongCurrent = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Wr0ngPassword!', newPassword: NEW_PASSWORD });
    expect(wrongCurrent.status).toBe(400);
    expect(wrongCurrent.body.error.code).toBe('AUTH_CURRENT_PASSWORD_INCORRECT');

    const weak = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: DEFAULT_PASSWORD, newPassword: 'weakpass' });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');

    const same = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: DEFAULT_PASSWORD, newPassword: DEFAULT_PASSWORD });
    expect(same.status).toBe(400);
    expect(same.body.error.code).toBe('VALIDATION_ERROR');

    const success = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: DEFAULT_PASSWORD, newPassword: NEW_PASSWORD });

    expect(success.status).toBe(200);
    expect(success.body.data.accessToken).toEqual(expect.any(String));
    expect(success.body.data.user.mustChangePassword).toBe(false);

    const oldToken = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(oldToken.status).toBe(401);
    expect(oldToken.body.error.code).toBe('AUTH_TOKEN_EXPIRED');

    const newToken = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${success.body.data.accessToken}`);
    expect(newToken.status).toBe(200);
    expect(newToken.body.data.id).toBe(success.body.data.user.id);
  });

  test('AC-7: logout revokes the token and DB deactivation blocks the next request', async () => {
    const { user, token } = await loginAs(ROLES.STUDENT, {}, app);

    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logout.status).toBe(204);

    const reused = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('AUTH_TOKEN_EXPIRED');

    const secondLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: DEFAULT_PASSWORD });
    expect(secondLogin.status).toBe(200);

    await User.updateOne({ _id: user._id }, { $set: { isActive: false } });
    const deactivated = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${secondLogin.body.data.accessToken}`);

    expect(deactivated.status).toBe(403);
    expect(deactivated.body.error.code).toBe('AUTH_ACCOUNT_DEACTIVATED');
  });

  test('AC-8: role and committeeIds are read from the DB on every request', async () => {
    const firstCommittee = '676767676767676767676767';
    const secondCommittee = '676767676767676767676768';
    const { user, token } = await loginAs(
      ROLES.COMMITTEE_STUDENT,
      { committeeIds: [firstCommittee] },
      app
    );

    const before = await request(app)
      .get('/api/v1/__test__/protected')
      .set('Authorization', `Bearer ${token}`);
    expect(before.status).toBe(200);
    expect(before.body.data.role).toBe(ROLES.COMMITTEE_STUDENT);
    expect(before.body.data.committeeIds).toEqual([firstCommittee]);

    await User.updateOne(
      { _id: user._id },
      { $set: { role: ROLES.COMMITTEE_FACULTY, committeeIds: [secondCommittee] } }
    );

    const after = await request(app)
      .get('/api/v1/__test__/protected')
      .set('Authorization', `Bearer ${token}`);
    expect(after.status).toBe(200);
    expect(after.body.data.role).toBe(ROLES.COMMITTEE_FACULTY);
    expect(after.body.data.committeeIds).toEqual([secondCommittee]);
  });

  test('AC-9: PATCH /users/me updates phone/department and strictly rejects role/email/isActive', async () => {
    const { token } = await loginAs(ROLES.STUDENT, {}, app);

    const updated = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '+91 98765 43210', department: 'Computer Science' });

    expect(updated.status).toBe(200);
    expect(updated.body.data.phone).toBe('+91 98765 43210');
    expect(updated.body.data.department).toBe('Computer Science');
    expect(updated.body.data.passwordHash).toBeUndefined();

    const stored = await User.findById(updated.body.data.id).lean();
    expect(stored.phone).toBe('+91 98765 43210');
    expect(stored.department).toBe('Computer Science');

    for (const forbidden of [{ role: 'ADMIN' }, { email: 'hijack@example.edu' }, { isActive: false }]) {
      const response = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', `Bearer ${token}`)
        .send(forbidden);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  test('AC-10: requireRole returns 403 RBAC_FORBIDDEN for the wrong role', async () => {
    const student = await loginAs(ROLES.STUDENT, {}, app);
    const admin = await loginAs(ROLES.ADMIN, {}, app);

    const forbidden = await request(app)
      .get('/api/v1/__test__/admin-only')
      .set('Authorization', student.authHeader);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('RBAC_FORBIDDEN');

    const allowed = await request(app)
      .get('/api/v1/__test__/admin-only')
      .set('Authorization', admin.authHeader);
    expect(allowed.status).toBe(200);
  });

  test('AC-11: each auth/profile event writes audit rows; failed login is anonymous and password-free', async () => {
    const { user, token } = await loginAs(ROLES.STUDENT, {}, app);

    await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ department: 'Accounts' });

    const changed = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: DEFAULT_PASSWORD, newPassword: NEW_PASSWORD });
    expect(changed.status).toBe(200);

    await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${changed.body.data.accessToken}`);

    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: 'Wr0ngPassword!' });

    const rows = await AuditLog.find({}).lean();
    const byAction = (action) => rows.filter((row) => row.action === action);

    expect(byAction('AUTH_LOGIN_SUCCESS')).toHaveLength(1);
    expect(byAction('AUTH_LOGIN_FAILED')).toHaveLength(1);
    expect(byAction('AUTH_PASSWORD_CHANGED')).toHaveLength(1);
    expect(byAction('AUTH_LOGOUT')).toHaveLength(1);
    expect(byAction('USER_UPDATED')).toHaveLength(1);

    const failed = byAction('AUTH_LOGIN_FAILED')[0];
    expect(failed.actorId).toBeNull();
    expect(failed.metadata).toEqual({ email: UNKNOWN_EMAIL });

    const success = byAction('AUTH_LOGIN_SUCCESS')[0];
    expect(String(success.actorId)).toBe(String(user._id));
    expect(String(success.targetId)).toBe(String(user._id));
    expect(byAction('USER_UPDATED')[0].metadata).toEqual({ self: true });

    const serialized = JSON.stringify(rows);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain(DEFAULT_PASSWORD);
    expect(serialized).not.toContain(NEW_PASSWORD);
  });
});
