const mongoose = require('mongoose');
const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { createTestUser, loginAs } = require('../helpers/auth');
const app = require('../../src/app');
const { ROLES } = require('../../src/constants/roles');
const catalog = require('../../src/modules/catalog');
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

async function seedDatabase() {
  return runSeed(SEED_ENV);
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

describe('BE-05 catalog API & committee members', () => {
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

  test('AC-1: after seed, GET /committees returns 4 and GET /categories returns 4 active categories with committee refs', async () => {
    await seedDatabase();
    const { authHeader } = await loginAs(ROLES.STUDENT, {}, app);

    const committees = await request(app)
      .get('/api/v1/committees')
      .set('Authorization', authHeader);

    expect(committees.status).toBe(200);
    expect(committees.body.success).toBe(true);
    expect(committees.body.data).toHaveLength(4);
    expect(committees.body.meta).toMatchObject({ page: 1, total: 4, totalPages: 1 });

    const codes = committees.body.data.map((committee) => committee.code).sort();
    expect(codes).toEqual(['COMM_ACAD', 'COMM_ACC', 'COMM_GEN', 'COMM_RAG']);

    for (const committee of committees.body.data) {
      expect(committee).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          code: expect.any(String),
          name: expect.any(String),
          isActive: true,
        })
      );
      expect(committee._id).toBeUndefined();
      expect(committee.__v).toBeUndefined();
    }

    const categories = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', authHeader);

    expect(categories.status).toBe(200);
    expect(categories.body.data).toHaveLength(4);
    expect(categories.body.meta).toMatchObject({ total: 4 });

    for (const category of categories.body.data) {
      expect(category.isActive).toBe(true);
      expect(category.committee).toEqual(
        expect.objectContaining({
          id: category.committeeId,
          code: expect.any(String),
          name: expect.any(String),
        })
      );
      expect(category._id).toBeUndefined();
    }

    const committeeIds = new Set(
      committees.body.data.map((committee) => committee.id)
    );
    for (const category of categories.body.data) {
      expect(committeeIds.has(category.committeeId)).toBe(true);
    }
  });

  test('AC-2: includeInactive is honoured for ADMIN only; other roles always get active categories', async () => {
    await seedDatabase();
    const committee = await committeeByCode('COMM_GEN');
    const inactive = await catalog.upsertCategory({
      name: 'Inactive Category',
      description: 'Hidden from non-admins.',
      committeeId: committee._id,
      defaultPriority: 'LOW',
      isActive: false,
    });

    const student = await loginAs(ROLES.STUDENT, {}, app);
    const nonAdminAll = await request(app)
      .get('/api/v1/categories?includeInactive=true')
      .set('Authorization', student.authHeader);

    expect(nonAdminAll.status).toBe(200);
    expect(nonAdminAll.body.data).toHaveLength(4);
    expect(
      nonAdminAll.body.data.some((category) => category.id === String(inactive._id))
    ).toBe(false);

    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const adminAll = await request(app)
      .get('/api/v1/categories?includeInactive=true')
      .set('Authorization', admin.authHeader);

    expect(adminAll.status).toBe(200);
    expect(adminAll.body.data).toHaveLength(5);
    expect(
      adminAll.body.data.find((category) => category.id === String(inactive._id))
    ).toMatchObject({ isActive: false, name: 'Inactive Category' });

    const adminActiveOnly = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', admin.authHeader);

    expect(adminActiveOnly.body.data).toHaveLength(4);
    expect(adminActiveOnly.body.data.every((category) => category.isActive)).toBe(true);
  });

  test('AC-3: POST /categories is ADMIN-only, rejects duplicates/unknown committees and audits CATEGORY_CREATED', async () => {
    await seedDatabase();
    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const committee = await committeeByCode('COMM_ACAD');

    const created = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', admin.authHeader)
      .send({
        name: 'Scholarship',
        description: 'Scholarship and fee-waiver grievances.',
        committeeId: String(committee._id),
        defaultPriority: 'HIGH',
      });

    expect(created.status).toBe(201);
    expect(created.body.data).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: 'Scholarship',
        description: 'Scholarship and fee-waiver grievances.',
        committeeId: String(committee._id),
        defaultPriority: 'HIGH',
        isActive: true,
        committee: { id: String(committee._id), code: 'COMM_ACAD', name: committee.name },
      })
    );

    const auditRow = await AuditLog.findOne({ action: 'CATEGORY_CREATED' }).lean();
    expect(auditRow).toMatchObject({
      actorRole: ROLES.ADMIN,
      targetType: 'CATEGORY',
      afterState: {
        name: 'Scholarship',
        defaultPriority: 'HIGH',
        isActive: true,
      },
    });
    expect(String(auditRow.targetId)).toBe(created.body.data.id);
    expect(String(auditRow.actorId)).toBe(String(admin.user._id));

    const duplicate = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', admin.authHeader)
      .send({ name: 'Scholarship', committeeId: String(committee._id) });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('CATEGORY_DUPLICATE');

    const unknownCommittee = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', admin.authHeader)
      .send({ name: 'Orphan', committeeId: String(new mongoose.Types.ObjectId()) });

    expect(unknownCommittee.status).toBe(400);
    expect(unknownCommittee.body.error.code).toBe('VALIDATION_ERROR');
    expect(unknownCommittee.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'committeeId' })])
    );

    const student = await loginAs(ROLES.STUDENT, {}, app);
    const forbidden = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', student.authHeader)
      .send({ name: 'Not Allowed', committeeId: String(committee._id) });

    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('RBAC_FORBIDDEN');
  });

  test('AC-4: PATCH edits/toggles a category, audits CATEGORY_UPDATED and never touches existing tickets', async () => {
    await seedDatabase();
    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const committee = await committeeByCode('COMM_ACC');

    const created = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', admin.authHeader)
      .send({ name: 'Refund', committeeId: String(committee._id), defaultPriority: 'MEDIUM' });
    const categoryId = created.body.data.id;

    // A pre-existing ticket row must survive category deactivation untouched.
    const tickets = mongoose.connection.db.collection('tickets');
    const ticketId = new mongoose.Types.ObjectId();
    await tickets.insertOne({
      _id: ticketId,
      categoryId: new mongoose.Types.ObjectId(categoryId),
      status: 'OPEN',
    });

    const patched = await request(app)
      .patch(`/api/v1/categories/${categoryId}`)
      .set('Authorization', admin.authHeader)
      .send({
        name: 'Refund & Billing',
        description: 'Updated description.',
        defaultPriority: 'URGENT',
        isActive: false,
      });

    expect(patched.status).toBe(200);
    expect(patched.body.data).toMatchObject({
      id: categoryId,
      name: 'Refund & Billing',
      description: 'Updated description.',
      defaultPriority: 'URGENT',
      isActive: false,
      committeeId: String(committee._id),
      committee: { id: String(committee._id), code: 'COMM_ACC' },
    });

    const auditRow = await AuditLog.findOne({ action: 'CATEGORY_UPDATED' }).lean();
    expect(auditRow).toMatchObject({
      targetType: 'CATEGORY',
      beforeState: { name: 'Refund', defaultPriority: 'MEDIUM', isActive: true },
      afterState: { name: 'Refund & Billing', defaultPriority: 'URGENT', isActive: false },
    });
    expect(String(auditRow.targetId)).toBe(categoryId);

    const storedTicket = await tickets.findOne({ _id: ticketId });
    expect(String(storedTicket.categoryId)).toBe(categoryId);
    expect(storedTicket.status).toBe('OPEN');

    const reactivated = await request(app)
      .patch(`/api/v1/categories/${categoryId}`)
      .set('Authorization', admin.authHeader)
      .send({ isActive: true });

    expect(reactivated.status).toBe(200);
    expect(reactivated.body.data.isActive).toBe(true);

    const second = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', admin.authHeader)
      .send({ name: 'Hostel', committeeId: String(committee._id) });

    const duplicateRename = await request(app)
      .patch(`/api/v1/categories/${second.body.data.id}`)
      .set('Authorization', admin.authHeader)
      .send({ name: 'Refund & Billing' });

    expect(duplicateRename.status).toBe(409);
    expect(duplicateRename.body.error.code).toBe('CATEGORY_DUPLICATE');
  });

  test('AC-5: members endpoint enforces committee scope/roles and returns active CommitteeMember DTOs without email', async () => {
    await seedDatabase();
    const acad = await committeeByCode('COMM_ACAD');
    const gen = await committeeByCode('COMM_GEN');

    const acadFaculty = await loginAs(ROLES.COMMITTEE_FACULTY, { committeeIds: [acad._id] }, app);
    const memberStudent = await createTestUser({
      role: ROLES.COMMITTEE_STUDENT,
      name: 'Member Student',
      committeeIds: [acad._id],
    });
    await createTestUser({
      role: ROLES.COMMITTEE_FACULTY,
      name: 'Second Faculty',
      committeeIds: [acad._id],
    });
    await createTestUser({
      role: ROLES.COMMITTEE_FACULTY,
      name: 'Inactive Faculty',
      committeeIds: [acad._id],
      isActive: false,
    });
    await createTestUser({
      role: ROLES.COMMITTEE_FACULTY,
      name: 'Other Committee Faculty',
      committeeIds: [gen._id],
    });
    await createTestUser({ role: ROLES.STUDENT, name: 'Plain Student' });

    const ownCommittee = await request(app)
      .get(`/api/v1/committees/${acad._id}/members`)
      .set('Authorization', acadFaculty.authHeader);

    expect(ownCommittee.status).toBe(200);
    expect(ownCommittee.body.data).toHaveLength(3);
    expect(ownCommittee.body.data.map((member) => member.name).sort()).toEqual([
      'Member Student',
      'Second Faculty',
      'Test User',
    ]);

    const ids = ownCommittee.body.data.map((member) => member.id);
    expect(ids).toContain(String(acadFaculty.user._id));
    expect(ids).toContain(String(memberStudent._id));

    for (const member of ownCommittee.body.data) {
      expect(Object.keys(member).sort()).toEqual(['designation', 'id', 'name', 'role']);
      expect([ROLES.COMMITTEE_STUDENT, ROLES.COMMITTEE_FACULTY]).toContain(member.role);
    }

    const otherFaculty = await loginAs(ROLES.COMMITTEE_FACULTY, { committeeIds: [gen._id] }, app);
    const otherCommittee = await request(app)
      .get(`/api/v1/committees/${acad._id}/members`)
      .set('Authorization', otherFaculty.authHeader);

    expect(otherCommittee.status).toBe(403);
    expect(otherCommittee.body.error.code).toBe('RBAC_FORBIDDEN');

    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const adminAny = await request(app)
      .get(`/api/v1/committees/${gen._id}/members`)
      .set('Authorization', admin.authHeader);
    expect(adminAny.status).toBe(200);

    const committeeStudent = await loginAs(ROLES.COMMITTEE_STUDENT, { committeeIds: [acad._id] }, app);
    const studentForbidden = await request(app)
      .get(`/api/v1/committees/${acad._id}/members`)
      .set('Authorization', committeeStudent.authHeader);
    expect(studentForbidden.status).toBe(403);
    expect(studentForbidden.body.error.code).toBe('RBAC_FORBIDDEN');

    const complainant = await loginAs(ROLES.STUDENT, {}, app);
    const complainantForbidden = await request(app)
      .get(`/api/v1/committees/${acad._id}/members`)
      .set('Authorization', complainant.authHeader);
    expect(complainantForbidden.status).toBe(403);
    expect(complainantForbidden.body.error.code).toBe('RBAC_FORBIDDEN');
  });

  test('AC-6: unknown ids return 404 RESOURCE_NOT_FOUND and malformed ids return 400 VALIDATION_ERROR', async () => {
    await seedDatabase();
    const admin = await loginAs(ROLES.ADMIN, {}, app);
    const unknownId = String(new mongoose.Types.ObjectId());

    const unknownCommittee = await request(app)
      .get(`/api/v1/committees/${unknownId}/members`)
      .set('Authorization', admin.authHeader);
    expect(unknownCommittee.status).toBe(404);
    expect(unknownCommittee.body.error.code).toBe('RESOURCE_NOT_FOUND');

    const malformedCommittee = await request(app)
      .get('/api/v1/committees/not-an-object-id/members')
      .set('Authorization', admin.authHeader);
    expect(malformedCommittee.status).toBe(400);
    expect(malformedCommittee.body.error.code).toBe('VALIDATION_ERROR');

    const unknownCategory = await request(app)
      .patch(`/api/v1/categories/${unknownId}`)
      .set('Authorization', admin.authHeader)
      .send({ isActive: false });
    expect(unknownCategory.status).toBe(404);
    expect(unknownCategory.body.error.code).toBe('RESOURCE_NOT_FOUND');

    const malformedCategory = await request(app)
      .patch('/api/v1/categories/not-an-object-id')
      .set('Authorization', admin.authHeader)
      .send({ isActive: false });
    expect(malformedCategory.status).toBe(400);
    expect(malformedCategory.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('contract: resolveCategoryForTicket and getCommitteeRefs expose the documented module interface', async () => {
    await seedDatabase();
    const committee = await committeeByCode('COMM_ACAD');
    const category = await catalog.findCategoryByName('Academic/Exam');

    const resolved = await catalog.resolveCategoryForTicket(String(category._id));
    expect(String(resolved.category._id)).toBe(String(category._id));
    expect(String(resolved.committee._id)).toBe(String(committee._id));

    await Category.updateOne({ _id: category._id }, { $set: { isActive: false } });
    await expect(catalog.resolveCategoryForTicket(String(category._id))).rejects.toMatchObject({
      code: 'CATEGORY_INACTIVE',
      status: 400,
    });

    await expect(
      catalog.resolveCategoryForTicket(String(new mongoose.Types.ObjectId()))
    ).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND', status: 404 });
    await expect(catalog.resolveCategoryForTicket('malformed')).rejects.toMatchObject({
      code: 'RESOURCE_NOT_FOUND',
    });

    const refs = await catalog.getCommitteeRefs([
      String(committee._id),
      String(committee._id),
      'malformed',
      String(new mongoose.Types.ObjectId()),
    ]);

    expect(refs.size).toBe(1);
    expect(refs.get(String(committee._id))).toEqual({
      id: String(committee._id),
      code: 'COMM_ACAD',
      name: 'Academic & Examination Committee',
    });
  });
});
