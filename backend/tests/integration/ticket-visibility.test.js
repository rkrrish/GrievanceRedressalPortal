/**
 * BE-07 integration tests: committee/admin visibility and identity masking.
 *
 * Each acceptance criterion has at least one test prefixed with its AC id.
 * Fixtures are created through the public module interfaces (seed + auth +
 * ticket factory), then mutated directly where a later ticket's workflow does
 * not exist yet (assignment/status/resolution columns on the mutable Ticket).
 */
const mongoose = require('mongoose');
const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { loginAs } = require('../helpers/auth');
const { createTicketAs } = require('../helpers/tickets');
const app = require('../../src/app');
const { ROLES } = require('../../src/constants/roles');
const { TICKET_STATUS_VALUES } = require('../../src/constants/ticketStatus');
const catalog = require('../../src/modules/catalog');
const { Ticket } = require('../../src/modules/tickets/ticket.model');
const { runSeed } = require('../../src/scripts/seedInit');
const { loginLimiter } = require('../../src/modules/auth/auth.routes');

const SEED_ENV = Object.freeze({
  MONGO_URI: process.env.MONGO_URI,
  ADMIN_FULL_NAME: 'System Administrator',
  ADMIN_EMAIL: 'admin@resolve-with-0.edu',
  ADMIN_INITIAL_PASSWORD: 'ChangeMe@1234',
});

const STUDENT_PROFILE = Object.freeze({
  department: 'Computer Science',
  institutionalId: 'STU-001',
  phone: '9876543210',
});

async function committeeByCode(code) {
  const committee = await catalog.findCommitteeByCode(code);
  if (!committee) throw new Error(`Committee ${code} was not seeded.`);
  return committee;
}

async function resetLoginLimiter() {
  await loginLimiter.resetKey('127.0.0.1');
  await loginLimiter.resetKey('::ffff:127.0.0.1');
}

function auth(session) {
  return session.authHeader;
}

/**
 * Deep key scan of a JSON value.
 *
 * @param {*} value
 * @param {Set<string>} [keys]
 * @returns {Set<string>}
 */
function collectKeys(value, keys = new Set()) {
  if (Array.isArray(value)) {
    for (const entry of value) collectKeys(entry, keys);
  } else if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      keys.add(key);
      collectKeys(entry, keys);
    }
  }
  return keys;
}

/**
 * Seed the DB and log in one user per role used across the suite.
 */
async function seedAndLogin() {
  await runSeed(SEED_ENV);

  const general = await committeeByCode('COMM_GEN');
  const academic = await committeeByCode('COMM_ACAD');
  const generalCategory = await catalog.findCategoryByName('General');
  const academicCategory = await catalog.findCategoryByName('Academic/Exam');

  const student = await loginAs(ROLES.STUDENT, { ...STUDENT_PROFILE }, app);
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
  const multiFaculty = await loginAs(
    ROLES.COMMITTEE_FACULTY,
    { committeeIds: [general._id, academic._id] },
    app
  );
  const admin = await loginAs(ROLES.ADMIN, {}, app);

  return {
    general,
    academic,
    generalCategory,
    academicCategory,
    student,
    committeeStudent,
    committeeFaculty,
    multiFaculty,
    admin,
  };
}

describe('BE-07 committee/admin visibility & identity masking', () => {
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

  test('AC-1: COMMITTEE_STUDENT list/detail expose complainant {name,designation} only', async () => {
    const { generalCategory, student, committeeStudent, committeeFaculty } = await seedAndLogin();

    const listTicket = await createTicketAs(student.user, {
      subject: 'Masked identity list fixture',
      categoryId: generalCategory._id,
    });
    const detailTicket = await createTicketAs(student.user, {
      subject: 'Masked identity detail fixture',
      categoryId: generalCategory._id,
    });

    // Actor paths are exercised too: assignee + resolution author.
    await Ticket.updateOne(
      { _id: detailTicket._id },
      {
        $set: {
          currentAssigneeId: committeeFaculty.user._id,
          resolvedById: committeeFaculty.user._id,
          resolvedAt: new Date(),
          resolutionSummary: 'Resolved after review.',
        },
      }
    );

    const list = await request(app).get('/api/v1/tickets').set('Authorization', auth(committeeStudent));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(2);

    for (const item of list.body.data) {
      expect(item.complainant).toEqual({
        name: student.user.name,
        designation: student.user.designation,
      });
      expect(Object.keys(item.complainant).sort()).toEqual(['designation', 'name']);
    }

    const detail = await request(app)
      .get(`/api/v1/tickets/${detailTicket._id}`)
      .set('Authorization', auth(committeeStudent));
    expect(detail.status).toBe(200);
    expect(detail.body.data.complainant).toEqual({
      name: student.user.name,
      designation: student.user.designation,
    });
    expect(detail.body.data.description).toEqual(detailTicket.description);

    const forbiddenKeys = [
      'requesterId',
      'email',
      'phone',
      'department',
      'institutionalId',
      'userId',
      'passwordHash',
    ];

    for (const response of [list, detail]) {
      const keys = collectKeys(response.body);
      for (const key of forbiddenKeys) {
        expect(keys).not.toContain(key);
      }

      const json = JSON.stringify(response.body);
      expect(json).not.toContain(student.user.email);
      expect(json).not.toContain(STUDENT_PROFILE.phone);
      expect(json).not.toContain(STUDENT_PROFILE.department);
      expect(json).not.toContain(STUDENT_PROFILE.institutionalId);
      expect(json).not.toContain('passwordHash');
    }

    // The list ticket really is the in-scope one, not a leak of another row.
    expect(list.body.data.map((item) => item.id)).toContain(String(listTicket._id));
  });

  test('AC-2: COMMITTEE_FACULTY receives the full complainant profile', async () => {
    const { generalCategory, student, committeeFaculty } = await seedAndLogin();

    const ticket = await createTicketAs(student.user, {
      subject: 'Full profile faculty fixture',
      categoryId: generalCategory._id,
    });

    const expectedComplainant = {
      id: String(student.user._id),
      name: student.user.name,
      designation: student.user.designation,
      email: student.user.email,
      phone: STUDENT_PROFILE.phone,
      department: STUDENT_PROFILE.department,
      institutionalId: STUDENT_PROFILE.institutionalId,
    };

    const list = await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', auth(committeeFaculty));
    expect(list.status).toBe(200);
    expect(list.body.data[0].complainant).toEqual(expectedComplainant);

    const detail = await request(app)
      .get(`/api/v1/tickets/${ticket._id}`)
      .set('Authorization', auth(committeeFaculty));
    expect(detail.status).toBe(200);
    expect(detail.body.data.complainant).toEqual(expectedComplainant);
  });

  test('AC-3: committee scope is limited to user.committeeIds and out-of-scope ids are 403', async () => {
    const {
      general,
      academic,
      generalCategory,
      academicCategory,
      student,
      committeeStudent,
      multiFaculty,
    } = await seedAndLogin();

    const generalTicket = await createTicketAs(student.user, {
      subject: 'General committee scope fixture',
      categoryId: generalCategory._id,
    });
    const academicTicket = await createTicketAs(student.user, {
      subject: 'Academic committee scope fixture',
      categoryId: academicCategory._id,
    });

    const list = await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', auth(committeeStudent));
    expect(list.status).toBe(200);
    expect(list.body.data.map((item) => item.id)).toEqual([String(generalTicket._id)]);
    expect(list.body.meta.total).toBe(1);

    const foreignDetail = await request(app)
      .get(`/api/v1/tickets/${academicTicket._id}`)
      .set('Authorization', auth(committeeStudent));
    expect(foreignDetail.status).toBe(403);
    expect(foreignDetail.body.error.code).toBe('RBAC_FORBIDDEN');

    const foreignFilter = await request(app)
      .get(`/api/v1/tickets?committeeId=${academic._id}`)
      .set('Authorization', auth(committeeStudent));
    expect(foreignFilter.status).toBe(403);
    expect(foreignFilter.body.error.code).toBe('RBAC_FORBIDDEN');

    const inScopeFilter = await request(app)
      .get(`/api/v1/tickets?committeeId=${general._id}`)
      .set('Authorization', auth(committeeStudent));
    expect(inScopeFilter.status).toBe(200);
    expect(inScopeFilter.body.meta.total).toBe(1);

    // A member of two committees sees both.
    const multi = await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', auth(multiFaculty));
    expect(multi.status).toBe(200);
    expect(multi.body.data.map((item) => item.id).sort()).toEqual(
      [String(generalTicket._id), String(academicTicket._id)].sort()
    );

    const unknown = await request(app)
      .get(`/api/v1/tickets/${new mongoose.Types.ObjectId()}`)
      .set('Authorization', auth(committeeStudent));
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('RESOURCE_NOT_FOUND');
  });

  test('AC-4: committee list filters (status/priority/category/committee/assignedToMe), sort and pagination', async () => {
    const { general, generalCategory, academicCategory, student, committeeFaculty } =
      await seedAndLogin();

    const now = Date.now();
    const open = await createTicketAs(student.user, {
      subject: 'Open general filter fixture',
      categoryId: generalCategory._id,
    });
    const resolved = await createTicketAs(student.user, {
      subject: 'Resolved general filter fixture',
      categoryId: generalCategory._id,
    });
    const urgent = await createTicketAs(student.user, {
      subject: 'Urgent general filter fixture',
      categoryId: generalCategory._id,
      priority: 'URGENT',
    });
    await createTicketAs(student.user, {
      subject: 'Academic filter fixture outside scope',
      categoryId: academicCategory._id,
    });

    await Ticket.updateOne(
      { _id: resolved._id },
      { $set: { status: 'RESOLVED', resolvedAt: new Date(), lastActivityAt: new Date(now - 3000) } }
    );
    await Ticket.updateOne(
      { _id: open._id },
      {
        $set: { currentAssigneeId: committeeFaculty.user._id, lastActivityAt: new Date(now - 2000) },
      }
    );
    await Ticket.updateOne({ _id: urgent._id }, { $set: { lastActivityAt: new Date(now - 1000) } });

    const base = await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', auth(committeeFaculty));
    expect(base.status).toBe(200);
    expect(base.body.meta).toMatchObject({ page: 1, limit: 20, total: 3, totalPages: 1 });
    expect(base.body.data.map((item) => item.id)).toEqual([
      String(urgent._id),
      String(open._id),
      String(resolved._id),
    ]);

    const byStatusCsv = await request(app)
      .get('/api/v1/tickets?status=OPEN,RESOLVED')
      .set('Authorization', auth(committeeFaculty));
    expect(byStatusCsv.body.meta.total).toBe(3);

    const byOpen = await request(app)
      .get('/api/v1/tickets?status=OPEN')
      .set('Authorization', auth(committeeFaculty));
    expect(byOpen.body.meta.total).toBe(2);

    const byPriority = await request(app)
      .get('/api/v1/tickets?priority=URGENT')
      .set('Authorization', auth(committeeFaculty));
    expect(byPriority.body.meta.total).toBe(1);
    expect(byPriority.body.data[0].id).toBe(String(urgent._id));

    const byCategory = await request(app)
      .get(`/api/v1/tickets?categoryId=${generalCategory._id}`)
      .set('Authorization', auth(committeeFaculty));
    expect(byCategory.body.meta.total).toBe(3);

    const byCommittee = await request(app)
      .get(`/api/v1/tickets?committeeId=${general._id}`)
      .set('Authorization', auth(committeeFaculty));
    expect(byCommittee.body.meta.total).toBe(3);

    const assignedToMe = await request(app)
      .get('/api/v1/tickets?assignedToMe=true')
      .set('Authorization', auth(committeeFaculty));
    expect(assignedToMe.status).toBe(200);
    expect(assignedToMe.body.meta.total).toBe(1);
    expect(assignedToMe.body.data[0].id).toBe(String(open._id));

    const paginated = await request(app)
      .get('/api/v1/tickets?page=2&limit=2')
      .set('Authorization', auth(committeeFaculty));
    expect(paginated.body.meta).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(paginated.body.data).toHaveLength(1);
    expect(paginated.body.data[0].id).toBe(String(resolved._id));

    // assignedToMe is committee-only; a complainant keeps their own scope.
    const complainant = await request(app)
      .get('/api/v1/tickets?assignedToMe=true')
      .set('Authorization', auth(student));
    expect(complainant.status).toBe(200);
    expect(complainant.body.meta.total).toBe(4);
  });

  test('AC-5: committee summary is committee-scoped, includes unassigned and honours committeeId', async () => {
    const {
      general,
      academic,
      generalCategory,
      academicCategory,
      student,
      committeeStudent,
      multiFaculty,
      admin,
    } = await seedAndLogin();

    const openUnassigned = await createTicketAs(student.user, {
      subject: 'Summary open unassigned fixture',
      categoryId: generalCategory._id,
    });
    const openAssigned = await createTicketAs(student.user, {
      subject: 'Summary open assigned fixture',
      categoryId: generalCategory._id,
    });
    const resolvedGeneral = await createTicketAs(student.user, {
      subject: 'Summary resolved general fixture',
      categoryId: generalCategory._id,
    });
    await createTicketAs(student.user, {
      subject: 'Summary academic fixture',
      categoryId: academicCategory._id,
    });

    await Ticket.updateOne(
      { _id: openAssigned._id },
      { $set: { currentAssigneeId: committeeStudent.user._id } }
    );
    await Ticket.updateOne(
      { _id: resolvedGeneral._id },
      { $set: { status: 'RESOLVED', resolvedAt: new Date() } }
    );

    const expectedZeroFilled = {};
    for (const status of TICKET_STATUS_VALUES) expectedZeroFilled[status] = 0;

    const summary = await request(app)
      .get('/api/v1/tickets/summary')
      .set('Authorization', auth(committeeStudent));
    expect(summary.status).toBe(200);
    expect(summary.body.data.total).toBe(3);
    expect(summary.body.data.byStatus).toEqual({
      ...expectedZeroFilled,
      OPEN: 2,
      RESOLVED: 1,
    });
    // OPEN/UNDER_REVIEW/REOPENED without assignee: only openUnassigned.
    expect(summary.body.data.unassigned).toBe(1);

    const narrowed = await request(app)
      .get(`/api/v1/tickets/summary?committeeId=${general._id}`)
      .set('Authorization', auth(committeeStudent));
    expect(narrowed.status).toBe(200);
    expect(narrowed.body.data.total).toBe(3);

    const foreignCommittee = await request(app)
      .get(`/api/v1/tickets/summary?committeeId=${academic._id}`)
      .set('Authorization', auth(committeeStudent));
    expect(foreignCommittee.status).toBe(403);
    expect(foreignCommittee.body.error.code).toBe('RBAC_FORBIDDEN');

    const multiNarrowed = await request(app)
      .get(`/api/v1/tickets/summary?committeeId=${academic._id}`)
      .set('Authorization', auth(multiFaculty));
    expect(multiNarrowed.status).toBe(200);
    expect(multiNarrowed.body.data.total).toBe(1);
    expect(multiNarrowed.body.data.byStatus.OPEN).toBe(1);
    expect(multiNarrowed.body.data.unassigned).toBe(1);

    const adminSummary = await request(app)
      .get('/api/v1/tickets/summary')
      .set('Authorization', auth(admin));
    expect(adminSummary.status).toBe(403);
    expect(adminSummary.body.error.code).toBe('RBAC_FORBIDDEN');

    // Keep the variable meaningful: it is the fixture the unassigned count derives from.
    expect(String(openUnassigned._id)).toEqual(expect.any(String));
  });

  test('AC-6: ADMIN gets metadata-only list items and is blocked from detail/summary', async () => {
    const { generalCategory, academicCategory, student, admin } = await seedAndLogin();

    const generalTicket = await createTicketAs(student.user, {
      subject: 'Admin metadata general fixture',
      categoryId: generalCategory._id,
    });
    await createTicketAs(student.user, {
      subject: 'Admin metadata academic fixture',
      categoryId: academicCategory._id,
    });

    const list = await request(app).get('/api/v1/tickets').set('Authorization', auth(admin));
    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(2);
    expect(list.body.data).toHaveLength(2);

    for (const item of list.body.data) {
      expect(Object.keys(item).sort()).toEqual(
        [
          'category',
          'committee',
          'createdAt',
          'id',
          'priority',
          'status',
          'ticketNumber',
          'updatedAt',
        ].sort()
      );
      expect(item.subject).toBeUndefined();
      expect(item.description).toBeUndefined();
      expect(item.complainant).toBeUndefined();
      expect(item.assignee).toBeUndefined();
      expect(item.lastActivityAt).toBeUndefined();
    }

    const listJson = JSON.stringify(list.body);
    expect(listJson).not.toContain(generalTicket.subject);
    expect(listJson).not.toContain(generalTicket.description);
    expect(listJson).not.toContain(student.user.name);

    const detail = await request(app)
      .get(`/api/v1/tickets/${generalTicket._id}`)
      .set('Authorization', auth(admin));
    expect(detail.status).toBe(403);
    expect(detail.body.error.code).toBe('RBAC_FORBIDDEN');

    const unknownDetail = await request(app)
      .get(`/api/v1/tickets/${new mongoose.Types.ObjectId()}`)
      .set('Authorization', auth(admin));
    expect(unknownDetail.status).toBe(404);

    const summary = await request(app)
      .get('/api/v1/tickets/summary')
      .set('Authorization', auth(admin));
    expect(summary.status).toBe(403);
    expect(summary.body.error.code).toBe('RBAC_FORBIDDEN');
  });

  test('AC-7: assignee/resolution actors are rendered via toActor (id omitted for COMMITTEE_STUDENT)', async () => {
    const { generalCategory, student, committeeStudent, committeeFaculty } = await seedAndLogin();

    const ticket = await createTicketAs(student.user, {
      subject: 'Actor rendering fixture',
      categoryId: generalCategory._id,
    });
    await Ticket.updateOne(
      { _id: ticket._id },
      {
        $set: {
          currentAssigneeId: committeeFaculty.user._id,
          resolvedById: committeeFaculty.user._id,
          resolvedAt: new Date(),
          resolutionSummary: 'Reviewed and resolved.',
        },
      }
    );

    const maskedExpected = {
      name: committeeFaculty.user.name,
      designation: committeeFaculty.user.designation,
      role: ROLES.COMMITTEE_FACULTY,
    };

    const studentList = await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', auth(committeeStudent));
    const studentItem = studentList.body.data.find((item) => item.id === String(ticket._id));
    expect(studentItem.assignee).toEqual(maskedExpected);

    const studentDetail = await request(app)
      .get(`/api/v1/tickets/${ticket._id}`)
      .set('Authorization', auth(committeeStudent));
    expect(studentDetail.status).toBe(200);
    expect(studentDetail.body.data.assignee).toEqual(maskedExpected);
    expect(studentDetail.body.data.resolution.resolvedBy).toEqual(maskedExpected);

    const facultyExpected = {
      id: String(committeeFaculty.user._id),
      ...maskedExpected,
    };

    const facultyList = await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', auth(committeeFaculty));
    const facultyItem = facultyList.body.data.find((item) => item.id === String(ticket._id));
    expect(facultyItem.assignee).toEqual(facultyExpected);

    const facultyDetail = await request(app)
      .get(`/api/v1/tickets/${ticket._id}`)
      .set('Authorization', auth(committeeFaculty));
    expect(facultyDetail.body.data.assignee).toEqual(facultyExpected);
    expect(facultyDetail.body.data.resolution.resolvedBy).toEqual(facultyExpected);
  });

  test('AC-8: complainant behaviour from BE-06 is unchanged', async () => {
    const { student } = await seedAndLogin();
    const otherStudent = await loginAs(ROLES.STUDENT, {}, app);

    const own = await createTicketAs(student.user, { subject: 'Own complainant regression fixture' });
    const foreign = await createTicketAs(otherStudent.user, {
      subject: 'Foreign complainant regression fixture',
    });

    const list = await request(app).get('/api/v1/tickets').set('Authorization', auth(student));
    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(1);
    expect(list.body.data.map((item) => item.id)).toEqual([String(own._id)]);
    expect(list.body.data[0].complainant).toBeUndefined();

    const detail = await request(app)
      .get(`/api/v1/tickets/${own._id}`)
      .set('Authorization', auth(student));
    expect(detail.status).toBe(200);
    expect(detail.body.data.complainant).toBeUndefined();
    expect(detail.body.data.description).toEqual(own.description);

    const foreignDetail = await request(app)
      .get(`/api/v1/tickets/${foreign._id}`)
      .set('Authorization', auth(student));
    expect(foreignDetail.status).toBe(403);
    expect(foreignDetail.body.error.code).toBe('RBAC_FORBIDDEN');

    const summary = await request(app)
      .get('/api/v1/tickets/summary')
      .set('Authorization', auth(student));
    expect(summary.status).toBe(200);
    expect(summary.body.data.total).toBe(1);
    expect(summary.body.data.byStatus.OPEN).toBe(1);
  });
});
