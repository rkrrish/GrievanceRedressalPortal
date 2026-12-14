/**
 * BE-14 end-to-end master checklist (spec 00 §4, ADD Part D).
 *
 * One scripted scenario from an empty database proves the prototype flow
 * through the real HTTP API only:
 *   seed ×2 → admin forced password change → admin creates the 4 role users →
 *   student submits an Academic/Exam grievance → committee student sees the
 *   masked complainant and cannot resolve → faculty assigns, posts an internal
 *   note (hidden from the student) and a public reply, resolves → student
 *   feedback → admin exports the immutable audit CSV.
 */
const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const app = require('../../src/app');
const { ROLES } = require('../../src/constants/roles');
const { runSeed } = require('../../src/scripts/seedInit');
const { loginLimiter } = require('../../src/modules/auth/auth.routes');
const { User } = require('../../src/modules/users/user.model');

const SEED_ENV = Object.freeze({
  MONGO_URI: process.env.MONGO_URI,
  ADMIN_FULL_NAME: 'System Administrator',
  ADMIN_EMAIL: 'admin@resolve-with-0.edu',
  ADMIN_INITIAL_PASSWORD: 'ChangeMe@1234',
});

const ADMIN_EMAIL = SEED_ENV.ADMIN_EMAIL;
const ADMIN_TEMP_PASSWORD = SEED_ENV.ADMIN_INITIAL_PASSWORD;
const ADMIN_PASSWORD = 'Adm1nPassw0rd!2';
const USER_TEMP_PASSWORD = 'TempPassw0rd!1';
const USER_PASSWORD = 'Us3rPassw0rd!2';

const SUBJECT = 'Academic exam re-evaluation request';
const DESCRIPTION =
  'My internal exam marks were not uploaded correctly for paper 2. I request a re-evaluation and a corrected record.';
const INTERNAL_NOTE =
  'INTERNAL: verify the answer script and attendance sheet before replying to the student.';
const PUBLIC_REPLY =
  'PUBLIC: We checked your answer script and the marks will be corrected in the portal.';
const RESOLUTION_SUMMARY =
  'The answer script was re-evaluated and the corrected marks were published to the student record.';
const FEEDBACK_COMMENT = 'The correction was fast and clearly communicated.';

async function resetLoginLimiter() {
  await loginLimiter.resetKey('127.0.0.1');
  await loginLimiter.resetKey('::ffff:127.0.0.1');
}

async function login(email, password) {
  await resetLoginLimiter();
  return request(app).post('/api/v1/auth/login').send({ email, password });
}

function changePassword(token, currentPassword, newPassword) {
  return request(app)
    .post('/api/v1/auth/change-password')
    .set('Authorization', `Bearer ${token}`)
    .send({ currentPassword, newPassword });
}

/**
 * Log in with a temporary password, prove the gate blocks a normal route,
 * then rotate the password and return the fresh session.
 */
async function loginAndRotatePassword(email, temporaryPassword, newPassword) {
  const loginResponse = await login(email, temporaryPassword);
  expect(loginResponse.status).toBe(200);
  expect(loginResponse.body.data.user.mustChangePassword).toBe(true);

  const temporaryToken = loginResponse.body.data.accessToken;
  const gated = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${temporaryToken}`);
  // /auth/me is gate-exempt; a business route is the real proof.
  expect(gated.status).toBe(200);

  const blocked = await request(app)
    .get('/api/v1/committees')
    .set('Authorization', `Bearer ${temporaryToken}`);
  expect(blocked.status).toBe(403);
  expect(blocked.body.error.code).toBe('AUTH_PASSWORD_CHANGE_REQUIRED');

  const changed = await changePassword(temporaryToken, temporaryPassword, newPassword);
  expect(changed.status).toBe(200);
  expect(changed.body.data.user.mustChangePassword).toBe(false);

  return {
    token: changed.body.data.accessToken,
    authHeader: `Bearer ${changed.body.data.accessToken}`,
    user: changed.body.data.user,
  };
}

function get(path, session) {
  return request(app).get(path).set('Authorization', session.authHeader);
}

function post(path, session, body) {
  return request(app).post(path).set('Authorization', session.authHeader).send(body);
}

describe('BE-14 end-to-end master checklist', () => {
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

  test('AC-1: full checklist scenario is green from an empty database', async () => {
    // ── 1. Seed twice: idempotent, no duplicate records ────────────────────
    const firstSeed = await runSeed(SEED_ENV);
    const secondSeed = await runSeed(SEED_ENV);

    expect(firstSeed).toEqual({ committees: 4, categories: 4, adminCreated: true });
    expect(secondSeed).toEqual({ committees: 4, categories: 4, adminCreated: false });
    expect(await User.countDocuments()).toBe(1);

    // ── 2. Initial ADMIN must change the temporary password ────────────────
    const adminLogin = await login(ADMIN_EMAIL, ADMIN_TEMP_PASSWORD);
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.data.user.mustChangePassword).toBe(true);
    const adminTempToken = adminLogin.body.data.accessToken;

    const adminGated = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminTempToken}`);
    expect(adminGated.status).toBe(403);
    expect(adminGated.body.error.code).toBe('AUTH_PASSWORD_CHANGE_REQUIRED');

    const adminChanged = await changePassword(
      adminTempToken,
      ADMIN_TEMP_PASSWORD,
      ADMIN_PASSWORD
    );
    expect(adminChanged.status).toBe(200);
    const admin = {
      token: adminChanged.body.data.accessToken,
      authHeader: `Bearer ${adminChanged.body.data.accessToken}`,
      user: adminChanged.body.data.user,
    };
    expect((await get('/api/v1/admin/users', admin)).status).toBe(200);

    // ── 3. Resolve catalog ids through the API ─────────────────────────────
    const committeesResponse = await get('/api/v1/committees?limit=50', admin);
    expect(committeesResponse.status).toBe(200);
    const academicCommittee = committeesResponse.body.data.find(
      (committee) => committee.code === 'COMM_ACAD'
    );
    expect(academicCommittee).toBeDefined();

    const categoriesResponse = await get('/api/v1/categories?limit=50', admin);
    expect(categoriesResponse.status).toBe(200);
    const academicCategory = categoriesResponse.body.data.find(
      (category) => category.name === 'Academic/Exam'
    );
    expect(academicCategory).toBeDefined();
    expect(academicCategory.committeeId).toBe(academicCommittee.id);

    // ── 4. ADMIN creates one user of each role ─────────────────────────────
    const userSpecs = [
      {
        role: ROLES.STUDENT,
        name: 'Aarav Sharma',
        email: 'e2e.student@example.edu',
        designation: 'Student',
        committeeIds: [],
      },
      {
        role: ROLES.FACULTY_STAFF,
        name: 'Meera Iyer',
        email: 'e2e.staff@example.edu',
        designation: 'Lab Assistant',
        committeeIds: [],
      },
      {
        role: ROLES.COMMITTEE_STUDENT,
        name: 'Kabir Nair',
        email: 'e2e.committee.student@example.edu',
        designation: 'Student Member',
        committeeIds: [academicCommittee.id],
      },
      {
        role: ROLES.COMMITTEE_FACULTY,
        name: 'Ananya Rao',
        email: 'e2e.committee.faculty@example.edu',
        designation: 'Professor',
        committeeIds: [academicCommittee.id],
      },
    ];

    const createdUsers = {};
    for (const spec of userSpecs) {
      const response = await post('/api/v1/admin/users', admin, {
        ...spec,
        temporaryPassword: USER_TEMP_PASSWORD,
      });
      expect([spec.role, response.status]).toEqual([spec.role, 201]);
      expect(response.body.data.mustChangePassword).toBe(true);
      createdUsers[spec.role] = response.body.data;
    }

    // ── 5. Each provisioned user rotates the temporary password ────────────
    const sessions = {};
    for (const spec of userSpecs) {
      sessions[spec.role] = await loginAndRotatePassword(
        spec.email,
        USER_TEMP_PASSWORD,
        USER_PASSWORD
      );
    }

    const student = sessions[ROLES.STUDENT];
    const committeeStudent = sessions[ROLES.COMMITTEE_STUDENT];
    const committeeFaculty = sessions[ROLES.COMMITTEE_FACULTY];

    // ── 6. STUDENT submits an Academic/Exam grievance ──────────────────────
    const createResponse = await post('/api/v1/tickets', student, {
      subject: SUBJECT,
      description: DESCRIPTION,
      categoryId: academicCategory.id,
    });
    expect(createResponse.status).toBe(201);

    const ticket = createResponse.body.data;
    const ticketId = ticket.id;
    expect(ticket.ticketNumber).toMatch(/^GRV-\d{4}-00001$/);
    expect(ticket.status).toBe('OPEN');
    expect(ticket.committee).toMatchObject({
      id: academicCommittee.id,
      code: 'COMM_ACAD',
    });

    // ── 7. COMMITTEE_STUDENT sees masked identity and cannot resolve ───────
    const committeeView = await get(`/api/v1/tickets/${ticketId}`, committeeStudent);
    expect(committeeView.status).toBe(200);
    expect(committeeView.body.data.complainant).toEqual({
      name: 'Aarav Sharma',
      designation: 'Student',
    });
    expect(committeeView.body.data.complainant.id).toBeUndefined();
    expect(committeeView.body.data).not.toHaveProperty('requesterId');

    const committeeSerialized = JSON.stringify(committeeView.body);
    for (const privateValue of [
      'e2e.student@example.edu',
      createdUsers[ROLES.STUDENT].id,
      'phone',
      'institutionalId',
    ]) {
      expect(committeeSerialized).not.toContain(privateValue);
    }

    const resolveAttempt = await post(
      `/api/v1/tickets/${ticketId}/transitions`,
      committeeStudent,
      {
        toStatus: 'RESOLVED',
        resolutionSummary: 'A committee student must never be able to resolve a case.',
      }
    );
    // From OPEN the RESOLVED edge itself does not exist, so the FSM rejects it
    // before role evaluation; the role denial is proved again below from
    // IN_PROGRESS where the edge does exist for faculty.
    expect(resolveAttempt.status).toBe(409);
    expect(resolveAttempt.body.error.code).toBe('TICKET_INVALID_TRANSITION');

    // ── 8. COMMITTEE_FACULTY assigns the case ───────────────────────────────
    const assignment = await post(`/api/v1/tickets/${ticketId}/assignments`, committeeFaculty, {
      assignedToId: createdUsers[ROLES.COMMITTEE_STUDENT].id,
      note: 'Please review the exam records before the committee meeting.',
    });
    expect(assignment.status).toBe(200);
    expect(assignment.body.data.status).toBe('ASSIGNED');
    expect(assignment.body.data.assignee.id).toBe(
      createdUsers[ROLES.COMMITTEE_STUDENT].id
    );

    // ── 9. Faculty internal note + public reply ────────────────────────────
    const internalNote = await post(`/api/v1/tickets/${ticketId}/messages`, committeeFaculty, {
      body: INTERNAL_NOTE,
      isInternal: true,
    });
    expect(internalNote.status).toBe(201);
    expect(internalNote.body.data.message.isInternal).toBe(true);

    const publicReply = await post(`/api/v1/tickets/${ticketId}/messages`, committeeFaculty, {
      body: PUBLIC_REPLY,
    });
    expect(publicReply.status).toBe(201);
    expect(publicReply.body.data.message.isInternal).toBe(false);

    // ── 10. Student thread hides the internal note, shows the reply ────────
    const studentThread = await get(`/api/v1/tickets/${ticketId}/messages`, student);
    expect(studentThread.status).toBe(200);
    const studentVisibleBodies = studentThread.body.data.map((message) => message.body);
    expect(studentVisibleBodies).toContain(PUBLIC_REPLY);
    expect(studentVisibleBodies).not.toContain(INTERNAL_NOTE);
    expect(JSON.stringify(studentThread.body)).not.toContain('INTERNAL: verify');

    // ── 11. Faculty drives ASSIGNED → IN_PROGRESS → RESOLVED ───────────────
    const inProgress = await post(`/api/v1/tickets/${ticketId}/transitions`, committeeFaculty, {
      toStatus: 'IN_PROGRESS',
    });
    expect(inProgress.status).toBe(200);
    expect(inProgress.body.data.status).toBe('IN_PROGRESS');

    // The resolve edge now exists: the committee student is still denied by role.
    const studentResolve = await post(
      `/api/v1/tickets/${ticketId}/transitions`,
      committeeStudent,
      {
        toStatus: 'RESOLVED',
        resolutionSummary: 'A committee student must never be able to resolve a case.',
      }
    );
    expect(studentResolve.status).toBe(403);
    expect(studentResolve.body.error.code).toBe('RBAC_FORBIDDEN');

    const resolved = await post(`/api/v1/tickets/${ticketId}/transitions`, committeeFaculty, {
      toStatus: 'RESOLVED',
      resolutionSummary: RESOLUTION_SUMMARY,
    });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.status).toBe('RESOLVED');
    expect(resolved.body.data.resolution).toMatchObject({
      summary: RESOLUTION_SUMMARY,
      resolvedBy: expect.objectContaining({
        id: createdUsers[ROLES.COMMITTEE_FACULTY].id,
      }),
    });

    // ── 12. Student submits post-resolution feedback (once) ────────────────
    const feedback = await post(`/api/v1/tickets/${ticketId}/feedback`, student, {
      rating: 5,
      comment: FEEDBACK_COMMENT,
    });
    expect(feedback.status).toBe(201);
    expect(feedback.body.data.feedback).toMatchObject({
      rating: 5,
      comment: FEEDBACK_COMMENT,
    });

    const duplicateFeedback = await post(`/api/v1/tickets/${ticketId}/feedback`, student, {
      rating: 1,
    });
    expect(duplicateFeedback.status).toBe(409);
    expect(duplicateFeedback.body.error.code).toBe('FEEDBACK_ALREADY_SUBMITTED');

    // ── 13. ADMIN exports the immutable audit trail as CSV ─────────────────
    const csvExport = await get('/api/v1/admin/audit-logs/export?format=csv', admin);
    expect(csvExport.status).toBe(200);
    expect(csvExport.headers['content-type']).toMatch(/^text\/csv/);
    expect(csvExport.headers['content-disposition']).toMatch(
      /^attachment; filename="audit-logs-\d{8}-\d{4}\.csv"$/
    );
    expect(csvExport.headers['x-export-truncated']).toBeUndefined();
    expect(csvExport.text.startsWith('\uFEFF')).toBe(true);
    expect(csvExport.text).toContain(
      'id,createdAt,action,actorRole,actorId,actorName,targetType,targetId'
    );

    for (const action of [
      'USER_CREATED',
      'AUTH_PASSWORD_CHANGED',
      'TICKET_CREATED',
      'TICKET_ASSIGNED',
      'MESSAGE_POSTED',
      'TICKET_STATUS_CHANGED',
      'TICKET_FEEDBACK_SUBMITTED',
    ]) {
      expect(csvExport.text).toContain(action);
    }

    // D-18: the exported audit rows never contain ticket free text or secrets.
    for (const secret of [DESCRIPTION, INTERNAL_NOTE, PUBLIC_REPLY, USER_PASSWORD]) {
      expect(csvExport.text).not.toContain(secret);
    }
  });
});
