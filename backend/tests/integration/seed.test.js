const path = require('path');
const { spawnSync } = require('child_process');

const {
  startTestDb,
  stopTestDb,
  clearTestDb,
  getTestDbUri,
} = require('../helpers/db');
const { runSeed, ADMIN_SKIP_MESSAGE } = require('../../src/scripts/seedInit');
const { Committee } = require('../../src/modules/catalog/committee.model');
const { Category } = require('../../src/modules/catalog/category.model');
const { User } = require('../../src/modules/users/user.model');
const { AuditLog } = require('../../src/modules/audit/audit.model');
const { comparePassword } = require('../../src/shared/password');

const SEED_SCRIPT = path.join(__dirname, '../../src/scripts/seedInit.js');

function seedEnv(overrides = {}) {
  return {
    MONGO_URI: 'mongodb://127.0.0.1:27017/grievance_test',
    ADMIN_FULL_NAME: 'System Administrator',
    ADMIN_EMAIL: 'admin@resolve-with-0.edu',
    ADMIN_INITIAL_PASSWORD: 'ChangeMe@1234',
    ...overrides,
  };
}

async function counts() {
  const [committees, categories, admins, auditRows] = await Promise.all([
    Committee.countDocuments(),
    Category.countDocuments(),
    User.countDocuments({ role: 'ADMIN' }),
    AuditLog.countDocuments({ action: 'USER_CREATED' }),
  ]);
  return { committees, categories, admins, auditRows };
}

describe('BE-02 identity & catalog seed', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  test('AC-1: empty DB seeds 4 committees, 4 categories and one ADMIN with an audit row', async () => {
    const result = await runSeed(seedEnv());

    expect(result).toEqual({ committees: 4, categories: 4, adminCreated: true });

    const committees = await Committee.find().lean();
    expect(committees).toHaveLength(4);
    expect(committees.map((committee) => committee.code).sort()).toEqual([
      'COMM_ACAD',
      'COMM_ACC',
      'COMM_GEN',
      'COMM_RAG',
    ]);
    expect(committees.every((committee) => committee.isActive === true)).toBe(true);

    const committeeByCode = Object.fromEntries(
      committees.map((committee) => [committee.code, committee])
    );

    const categories = await Category.find().lean();
    expect(categories).toHaveLength(4);

    const expectedCategories = [
      { name: 'Academic/Exam', code: 'COMM_ACAD', priority: 'MEDIUM' },
      { name: 'General', code: 'COMM_GEN', priority: 'MEDIUM' },
      { name: 'Ragging', code: 'COMM_RAG', priority: 'URGENT' },
      { name: 'Accounts', code: 'COMM_ACC', priority: 'MEDIUM' },
    ];

    for (const expected of expectedCategories) {
      const category = categories.find((item) => item.name === expected.name);
      expect(category).toBeDefined();
      expect(category.defaultPriority).toBe(expected.priority);
      expect(category.committeeId.toString()).toBe(
        committeeByCode[expected.code]._id.toString()
      );
      expect(category.isActive).toBe(true);
    }

    const admins = await User.find({ role: 'ADMIN' }).select('+passwordHash');
    expect(admins).toHaveLength(1);

    const admin = admins[0];
    expect(admin.email).toBe('admin@resolve-with-0.edu');
    expect(admin.name).toBe('System Administrator');
    expect(admin.designation).toBe('System Administrator');
    expect(admin.mustChangePassword).toBe(true);
    expect(admin.tokenVersion).toBe(0);
    expect(admin.committeeIds).toEqual([]);
    expect(admin.isActive).toBe(true);
    expect(admin.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(await comparePassword('ChangeMe@1234', admin.passwordHash)).toBe(true);

    const auditRows = await AuditLog.find({ action: 'USER_CREATED' }).lean();
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0].targetId.toString()).toBe(admin._id.toString());
    expect(auditRows[0].actorRole).toBe('ADMIN');
    expect(auditRows[0].metadata).toMatchObject({ source: 'seed:init' });
  });

  test('AC-2: a second run is idempotent, exits successfully and logs the skip message', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    try {
      await runSeed(seedEnv());
      const firstAdmin = await User.findOne({ role: 'ADMIN' }).select('+passwordHash');

      const second = await runSeed(seedEnv());

      expect(second).toEqual({ committees: 4, categories: 4, adminCreated: false });
      expect(await counts()).toEqual({
        committees: 4,
        categories: 4,
        admins: 1,
        auditRows: 1,
      });

      const secondAdmin = await User.findOne({ role: 'ADMIN' }).select('+passwordHash');
      expect(secondAdmin.tokenVersion).toBe(0);
      expect(secondAdmin.passwordHash).toBe(firstAdmin.passwordHash);
      expect(await comparePassword('ChangeMe@1234', secondAdmin.passwordHash)).toBe(true);

      const output = logSpy.mock.calls.flat().join('\n');
      expect(output).toContain(ADMIN_SKIP_MESSAGE);
      expect(output).not.toContain('ChangeMe@1234');
    } finally {
      logSpy.mockRestore();
    }
  });

  test('AC-2: the CLI exits 0 when the database is already seeded', async () => {
    await runSeed(seedEnv());

    const result = spawnSync(process.execPath, [SEED_SCRIPT], {
      env: {
        ...process.env,
        NODE_ENV: 'test',
        MONGO_URI: getTestDbUri(),
        ADMIN_FULL_NAME: 'System Administrator',
        ADMIN_EMAIL: 'admin@resolve-with-0.edu',
        ADMIN_INITIAL_PASSWORD: 'ChangeMe@1234',
      },
      encoding: 'utf8',
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain(ADMIN_SKIP_MESSAGE);
  });

  test('AC-3: missing seed variables reject before touching the database', async () => {
    const incomplete = seedEnv();
    delete incomplete.ADMIN_INITIAL_PASSWORD;

    await expect(runSeed(incomplete)).rejects.toThrow(/ADMIN_INITIAL_PASSWORD/);
    expect(await counts()).toEqual({
      committees: 0,
      categories: 0,
      admins: 0,
      auditRows: 0,
    });
  });

  test('AC-3: a weak ADMIN_INITIAL_PASSWORD rejects before touching the database', async () => {
    await expect(
      runSeed(seedEnv({ ADMIN_INITIAL_PASSWORD: 'weakpass' }))
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    expect(await counts()).toEqual({
      committees: 0,
      categories: 0,
      admins: 0,
      auditRows: 0,
    });
  });

  test('AC-3: the CLI exits 1 with a message for missing variables', () => {
    const result = spawnSync(process.execPath, [SEED_SCRIPT], {
      env: {
        ...process.env,
        NODE_ENV: 'test',
        MONGO_URI: '',
        ADMIN_EMAIL: '',
        ADMIN_INITIAL_PASSWORD: '',
      },
      encoding: 'utf8',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/MONGO_URI|ADMIN_EMAIL|ADMIN_INITIAL_PASSWORD/);
  });

  test('AC-3: the CLI exits 1 with a message for a weak password', () => {
    const result = spawnSync(process.execPath, [SEED_SCRIPT], {
      env: {
        ...process.env,
        NODE_ENV: 'test',
        MONGO_URI: 'mongodb://127.0.0.1:27017/never_connected',
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_INITIAL_PASSWORD: 'weakpass',
      },
      encoding: 'utf8',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/Password must be/);
  });

  test('AC-5: runSeed() is exported and can run twice against in-memory MongoDB', async () => {
    expect(typeof runSeed).toBe('function');

    await runSeed(seedEnv());
    await runSeed(seedEnv());

    expect(await counts()).toEqual({
      committees: 4,
      categories: 4,
      admins: 1,
      auditRows: 1,
    });
  });

  test('seed aborts when ADMIN_EMAIL is owned by a non-admin and no ADMIN exists', async () => {
    await User.create({
      name: 'Existing Student',
      email: 'admin@resolve-with-0.edu',
      passwordHash: '$2a$12$abcdefghijklmnopqrstuv',
      role: 'STUDENT',
      designation: 'Student',
      committeeIds: [],
    });

    await expect(runSeed(seedEnv())).rejects.toThrow(/non-admin user already exists/);

    expect(await User.countDocuments({ role: 'ADMIN' })).toBe(0);
    expect(await AuditLog.countDocuments({ action: 'USER_CREATED' })).toBe(0);
  });
});
