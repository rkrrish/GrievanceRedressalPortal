/**
 * BE-12 integration tests: attachments upload / secure download.
 *
 * Every acceptance criterion has at least one test prefixed with its AC id.
 * Uploads go through the real HTTP multipart endpoint; UPLOAD_DIR points at a
 * per-suite temp directory so "no file remains on disk" can be asserted by
 * listing it.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'be12-uploads-'));
const previousUploadDir = process.env.UPLOAD_DIR;
process.env.UPLOAD_DIR = uploadDir;

const request = require('supertest');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/db');
const { loginAs } = require('../helpers/auth');
const { createTicketAs } = require('../helpers/tickets');
const app = require('../../src/app');
const logger = require('../../src/shared/logger');
const { ROLES } = require('../../src/constants/roles');
const catalog = require('../../src/modules/catalog');
const { Ticket } = require('../../src/modules/tickets/ticket.model');
const { Attachment } = require('../../src/modules/conversations/attachment.model');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const { runSeed } = require('../../src/scripts/seedInit');
const { loginLimiter } = require('../../src/modules/auth/auth.routes');

const SEED_ENV = Object.freeze({
  MONGO_URI: process.env.MONGO_URI,
  ADMIN_FULL_NAME: 'System Administrator',
  ADMIN_EMAIL: 'admin@resolve-with-0.edu',
  ADMIN_INITIAL_PASSWORD: 'ChangeMe@1234',
});

const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('pdf attachment body')]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('jpeg body')]);
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('png body'),
]);

function pdf(name = 'evidence.pdf') {
  return { buffer: PDF, filename: name, mimeType: 'application/pdf' };
}

function jpeg(name = 'photo.jpg') {
  return { buffer: JPEG, filename: name, mimeType: 'image/jpeg' };
}

function png(name = 'scan.png') {
  return { buffer: PNG, filename: name, mimeType: 'image/png' };
}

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

function filesOnDisk() {
  const found = [];

  function walk(directory) {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(entryPath);
      else found.push(entryPath);
    }
  }

  walk(uploadDir);
  return found;
}

function clearUploadDir() {
  fs.rmSync(uploadDir, { recursive: true, force: true });
  fs.mkdirSync(uploadDir, { recursive: true });
}

function uploadFiles(session, ticketId, files, fields = {}) {
  let req = request(app)
    .post(`/api/v1/tickets/${ticketId}/attachments`)
    .set('Authorization', session.authHeader);

  for (const file of files) {
    req = req.attach('files', file.buffer, {
      filename: file.filename,
      contentType: file.mimeType,
    });
  }

  for (const [key, value] of Object.entries(fields)) {
    req = req.field(key, String(value));
  }

  return req;
}

function download(session, attachmentId) {
  return request(app)
    .get(`/api/v1/attachments/${attachmentId}`)
    .set('Authorization', session.authHeader);
}

function getTicket(session, ticketId) {
  return request(app)
    .get(`/api/v1/tickets/${ticketId}`)
    .set('Authorization', session.authHeader);
}

function assign(session, ticketId, assignedToId) {
  return request(app)
    .post(`/api/v1/tickets/${ticketId}/assignments`)
    .set('Authorization', session.authHeader)
    .send({ assignedToId: String(assignedToId) });
}

async function forceTicketState(ticketId, patch) {
  await Ticket.updateOne({ _id: ticketId }, { $set: patch });
  return Ticket.findById(ticketId).exec();
}

describe('BE-12 attachments (upload / secure download)', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    await resetLoginLimiter();
    clearUploadDir();
  });

  afterAll(async () => {
    await stopTestDb();
    fs.rmSync(uploadDir, { recursive: true, force: true });
    if (previousUploadDir === undefined) {
      delete process.env.UPLOAD_DIR;
    } else {
      process.env.UPLOAD_DIR = previousUploadDir;
    }
  });

  test('AC-1: 1–3 valid files upload to UPLOAD_DIR/YYYY/MM/<uuid>.<ext> with metadata in MongoDB', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const response = await uploadFiles(ctx.student, ticket._id, [
      pdf('first.pdf'),
      jpeg('second.jpg'),
      png('third.png'),
    ]);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveLength(3);

    const expectedMime = ['application/pdf', 'image/jpeg', 'image/png'];
    const expectedExt = ['pdf', 'jpg', 'png'];
    const expectedBuffers = [PDF, JPEG, PNG];

    for (const [index, item] of response.body.data.entries()) {
      expect(Object.keys(item).sort()).toEqual(
        ['createdAt', 'id', 'mimeType', 'originalName', 'sizeBytes', 'uploadedBy'].sort()
      );
      expect(item.mimeType).toBe(expectedMime[index]);
      expect(item.sizeBytes).toBe(expectedBuffers[index].length);
      expect(item.uploadedBy).toEqual({
        id: String(ctx.student.user._id),
        name: ctx.student.user.name,
        designation: ctx.student.user.designation,
        role: ROLES.STUDENT,
      });

      const stored = await Attachment.findById(item.id).select('+storagePath').lean();
      expect(stored).not.toBeNull();
      expect(stored.storedName).toMatch(new RegExp(`^[0-9a-f-]{36}\\.${expectedExt[index]}$`));
      expect(stored.storagePath).toMatch(
        new RegExp(`^\\d{4}/\\d{2}/[0-9a-f-]{36}\\.${expectedExt[index]}$`)
      );
      expect(stored.mimeType).toBe(expectedMime[index]);
      expect(stored.sizeBytes).toBe(expectedBuffers[index].length);
      expect(String(stored.ticketId)).toBe(String(ticket._id));

      const diskPath = path.join(uploadDir, stored.storagePath);
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(fs.readFileSync(diskPath).equals(expectedBuffers[index])).toBe(true);
    }
  });

  test('AC-2: >3 files / >5 MB ⇒ 413; wrong MIME or magic mismatch ⇒ 415; nothing remains on disk', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const tooMany = await uploadFiles(ctx.student, ticket._id, [
      pdf('1.pdf'),
      pdf('2.pdf'),
      pdf('3.pdf'),
      pdf('4.pdf'),
    ]);
    expect(tooMany.status).toBe(413);
    expect(tooMany.body.error.code).toBe('FILE_SIZE_EXCEEDED');
    expect(filesOnDisk()).toHaveLength(0);

    const oversized = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(5 * 1024 * 1024)]);
    const tooLarge = await uploadFiles(ctx.student, ticket._id, [
      { buffer: oversized, filename: 'huge.pdf', mimeType: 'application/pdf' },
    ]);
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe('FILE_SIZE_EXCEEDED');
    expect(filesOnDisk()).toHaveLength(0);

    const wrongMime = await uploadFiles(ctx.student, ticket._id, [
      { buffer: Buffer.from('plain text'), filename: 'note.txt', mimeType: 'text/plain' },
    ]);
    expect(wrongMime.status).toBe(415);
    expect(wrongMime.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
    expect(filesOnDisk()).toHaveLength(0);

    // Claimed PNG, but the bytes are text: magic-byte validation must reject it.
    const magicMismatch = await uploadFiles(ctx.student, ticket._id, [
      { buffer: Buffer.from('not really a png'), filename: 'fake.png', mimeType: 'image/png' },
    ]);
    expect(magicMismatch.status).toBe(415);
    expect(magicMismatch.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
    expect(filesOnDisk()).toHaveLength(0);

    // A valid first file must not survive when a later file in the request fails.
    const mixed = await uploadFiles(ctx.student, ticket._id, [
      pdf('valid-first.pdf'),
      { buffer: Buffer.from('still not a png'), filename: 'fake2.png', mimeType: 'image/png' },
    ]);
    expect(mixed.status).toBe(415);
    expect(mixed.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
    expect(filesOnDisk()).toHaveLength(0);
    expect(await Attachment.countDocuments({ ticketId: ticket._id })).toBe(0);
  });

  test('AC-3: upload permissions (complainant owner, faculty, assigned student only), ADMIN 403, CLOSED 409', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const owner = await uploadFiles(ctx.student, ticket._id, [pdf('owner.pdf')]);
    expect(owner.status).toBe(201);
    expect(owner.body.data[0].isInternal).toBeUndefined();
    expect((await Attachment.findById(owner.body.data[0].id).lean()).isInternal).toBe(false);

    const beforeForbidden = filesOnDisk().length;
    const complainantInternal = await uploadFiles(
      ctx.student,
      ticket._id,
      [pdf('internal-attempt.pdf')],
      { isInternal: 'true' }
    );
    expect(complainantInternal.status).toBe(403);
    expect(complainantInternal.body.error.code).toBe('INTERNAL_NOTE_FORBIDDEN');
    expect(filesOnDisk()).toHaveLength(beforeForbidden);

    const otherComplainant = await uploadFiles(ctx.otherStudent, ticket._id, [pdf('other.pdf')]);
    expect(otherComplainant.status).toBe(403);
    expect(otherComplainant.body.error.code).toBe('RBAC_FORBIDDEN');
    expect(filesOnDisk()).toHaveLength(beforeForbidden);

    const faculty = await uploadFiles(ctx.committeeFaculty, ticket._id, [pdf('faculty.pdf')], {
      isInternal: 'true',
    });
    expect(faculty.status).toBe(201);
    expect(faculty.body.data[0].isInternal).toBe(true);

    const studentUnassigned = await uploadFiles(ctx.committeeStudent, ticket._id, [
      pdf('student-unassigned.pdf'),
    ]);
    expect(studentUnassigned.status).toBe(403);
    expect(studentUnassigned.body.error.code).toBe('RBAC_FORBIDDEN');

    const assigned = await assign(ctx.committeeFaculty, ticket._id, ctx.committeeStudent.user._id);
    expect(assigned.status).toBe(200);

    const studentAssigned = await uploadFiles(ctx.committeeStudent, ticket._id, [
      pdf('student-assigned.pdf'),
    ]);
    expect(studentAssigned.status).toBe(201);

    const admin = await uploadFiles(ctx.admin, ticket._id, [pdf('admin.pdf')]);
    expect(admin.status).toBe(403);
    expect(admin.body.error.code).toBe('RBAC_FORBIDDEN');

    const outOfScope = await uploadFiles(ctx.otherCommitteeStudent, ticket._id, [
      pdf('out-of-scope.pdf'),
    ]);
    expect(outOfScope.status).toBe(403);
    expect(outOfScope.body.error.code).toBe('RBAC_FORBIDDEN');

    await forceTicketState(ticket._id, { status: 'CLOSED', closedAt: new Date() });
    for (const session of [ctx.student, ctx.committeeFaculty]) {
      const closed = await uploadFiles(session, ticket._id, [pdf('closed.pdf')]);
      expect([session.user.role, closed.status]).toEqual([session.user.role, 409]);
      expect(closed.body.error.code).toBe('TICKET_CLOSED');
    }
  });

  test('AC-4: download requires auth + ticket access, blocks internal for complainants, streams with safe headers', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const uploaded = await uploadFiles(ctx.student, ticket._id, [pdf('download.pdf')]);
    const attachmentId = uploaded.body.data[0].id;

    const unauthenticated = await request(app).get(`/api/v1/attachments/${attachmentId}`);
    expect(unauthenticated.status).toBe(401);

    const owner = await download(ctx.student, attachmentId);
    expect(owner.status).toBe(200);
    expect(owner.headers['content-type']).toBe('application/pdf');
    expect(owner.headers['x-content-type-options']).toBe('nosniff');
    expect(owner.headers['content-disposition']).toMatch(/^attachment;/);
    expect(Buffer.from(owner.body).equals(PDF)).toBe(true);

    for (const session of [ctx.otherStudent, ctx.otherCommitteeStudent, ctx.admin]) {
      const denied = await download(session, attachmentId);
      expect([session.user.role, denied.status]).toEqual([session.user.role, 403]);
      expect(denied.body.error.code).toBe('RBAC_FORBIDDEN');
    }

    const unknown = await download(ctx.student, '0123456789abcdef01234567');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('RESOURCE_NOT_FOUND');

    const internalUpload = await uploadFiles(
      ctx.committeeFaculty,
      ticket._id,
      [pdf('internal-download.pdf')],
      { isInternal: 'true' }
    );
    const internalId = internalUpload.body.data[0].id;

    const complainantInternal = await download(ctx.student, internalId);
    expect(complainantInternal.status).toBe(403);
    expect(complainantInternal.body.error.code).toBe('INTERNAL_NOTE_FORBIDDEN');

    const committeeInternal = await download(ctx.committeeStudent, internalId);
    expect(committeeInternal.status).toBe(200);

    // Missing file on disk ⇒ 404 + logged error.
    const missingUpload = await uploadFiles(ctx.student, ticket._id, [pdf('missing.pdf')]);
    const missingId = missingUpload.body.data[0].id;
    const missingRow = await Attachment.findById(missingId).select('+storagePath').lean();
    fs.unlinkSync(path.join(uploadDir, missingRow.storagePath));

    const errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    try {
      const missing = await download(ctx.student, missingId);
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('RESOURCE_NOT_FOUND');
      expect(errorSpy).toHaveBeenCalledWith(
        'Attachment file missing on disk.',
        expect.objectContaining({ attachmentId: missingId })
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  test('AC-5: client filename never influences the disk path (path traversal)', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    const response = await uploadFiles(ctx.student, ticket._id, [
      pdf('../../x.pdf'),
    ]);
    expect(response.status).toBe(201);

    const stored = await Attachment.findById(response.body.data[0].id)
      .select('+storagePath')
      .lean();
    expect(stored.storedName).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(stored.storagePath).toMatch(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.pdf$/);
    expect(stored.storagePath).not.toContain('..');
    expect(fs.existsSync(path.join(uploadDir, stored.storagePath))).toBe(true);

    for (const file of filesOnDisk()) {
      expect(file.startsWith(`${uploadDir}${path.sep}`)).toBe(true);
    }
    expect(fs.existsSync(path.join(uploadDir, '..', 'x.pdf'))).toBe(false);
  });

  test('AC-6: ticket detail attachments[] is visibility-filtered; isInternal only for committee; uploadedBy masked', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });

    await uploadFiles(ctx.student, ticket._id, [pdf('public.pdf')]);
    await uploadFiles(ctx.committeeFaculty, ticket._id, [pdf('internal.pdf')], {
      isInternal: 'true',
    });

    const complainantView = await getTicket(ctx.student, ticket._id);
    expect(complainantView.status).toBe(200);
    expect(complainantView.body.data.attachments).toHaveLength(1);
    expect(complainantView.body.data.attachments[0].originalName).toBe('public.pdf');
    expect(complainantView.body.data.attachments[0]).not.toHaveProperty('isInternal');
    expect(complainantView.body.data.attachments[0].uploadedBy.id).toEqual(
      String(ctx.student.user._id)
    );

    const studentCommitteeView = await getTicket(ctx.committeeStudent, ticket._id);
    expect(studentCommitteeView.status).toBe(200);
    expect(studentCommitteeView.body.data.attachments).toHaveLength(2);
    for (const attachment of studentCommitteeView.body.data.attachments) {
      expect(typeof attachment.isInternal).toBe('boolean');
      expect(attachment.uploadedBy.id).toBeUndefined();
      expect(attachment.uploadedBy).toEqual({
        name: expect.any(String),
        designation: expect.any(String),
        role: expect.any(String),
      });
    }

    const facultyView = await getTicket(ctx.committeeFaculty, ticket._id);
    expect(facultyView.status).toBe(200);
    expect(facultyView.body.data.attachments).toHaveLength(2);
    for (const attachment of facultyView.body.data.attachments) {
      expect(typeof attachment.isInternal).toBe('boolean');
      expect(attachment.uploadedBy.id).toEqual(expect.any(String));
    }
  });

  test('AC-7: ATTACHMENT_UPLOADED audit carries attachmentIds/isInternal only and bumps lastActivityAt', async () => {
    const ctx = await seedAndLogin();
    const ticket = await createTicketAs(ctx.student.user, {
      categoryId: ctx.generalCategory._id,
    });
    const oldActivity = new Date('2026-01-01T00:00:00.000Z');
    await forceTicketState(ticket._id, { lastActivityAt: oldActivity });

    const response = await uploadFiles(
      ctx.committeeFaculty,
      ticket._id,
      [pdf('one.pdf'), png('two.png')],
      { isInternal: 'true' }
    );
    expect(response.status).toBe(201);

    const stored = await Ticket.findById(ticket._id).lean();
    expect(new Date(stored.lastActivityAt).getTime()).toBeGreaterThan(oldActivity.getTime());

    const auditRow = await AuditLog.findOne({
      action: 'ATTACHMENT_UPLOADED',
      targetId: ticket._id,
    }).lean();
    expect(auditRow).not.toBeNull();
    expect(auditRow.actorRole).toBe(ROLES.COMMITTEE_FACULTY);
    expect(String(auditRow.actorId)).toBe(String(ctx.committeeFaculty.user._id));
    expect(auditRow.metadata).toEqual({
      attachmentIds: response.body.data.map((attachment) => attachment.id),
      isInternal: true,
    });
    expect(auditRow.beforeState).toBeNull();
    expect(auditRow.afterState).toBeNull();
  });

  test('AC-8: uploads are gitignored and never served statically', async () => {
    const staticAttempt = await request(app).get('/uploads/2026/12/anything.pdf');
    expect(staticAttempt.status).toBe(404);
    expect(staticAttempt.body.error.code).toBe('ROUTE_NOT_FOUND');

    const gitignore = fs.readFileSync(path.join(__dirname, '../../../.gitignore'), 'utf8');
    expect(gitignore).toMatch(/(^|\n)uploads\//);
  });
});
