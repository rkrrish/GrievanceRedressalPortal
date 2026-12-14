/**
 * Idempotent database bootstrap (spec 05, corrected by ADD D-03/D-04/D-05 and
 * the BE-02 ticket).
 *
 * Creates exactly 4 committees, 4 categories and 1 ADMIN on first run; later
 * runs change nothing. Only seed variables are validated here — the runtime
 * env validator (`config/env.js`) deliberately is not loaded because it
 * requires JWT_SECRET, which the seed does not need.
 *
 * `runSeed()` is exported for integration tests. The CLI wrapper is guarded by
 * `require.main === module` so requiring the module never exits the process.
 */
require('dotenv').config();

const mongoose = require('mongoose');

const catalog = require('../modules/catalog');
const users = require('../modules/users');
const { assertPasswordPolicy } = require('../shared/password');
const { ROLES } = require('../constants/roles');
const { TICKET_PRIORITIES } = require('../constants/ticketStatus');

// D-03: canonical committee codes (names/descriptions from spec 05 §5.3).
const COMMITTEES = [
  {
    code: 'COMM_ACAD',
    name: 'Academic & Examination Committee',
    description:
      'Handles course registration, grading, exam schedules, attendance, and academic matters.',
    isActive: true,
  },
  {
    code: 'COMM_GEN',
    name: 'General Grievance Committee',
    description:
      'Handles campus infrastructure, hostel, transport, library, IT, and general administration.',
    isActive: true,
  },
  {
    code: 'COMM_RAG',
    name: 'Anti-Ragging Committee',
    description:
      'Handles urgent complaints related to ragging, harassment, bullying, and student safety.',
    isActive: true,
  },
  {
    code: 'COMM_ACC',
    name: 'Accounts & Finance Committee',
    description:
      'Handles tuition fees, scholarships, refunds, fines, and billing discrepancies.',
    isActive: true,
  },
];

const CATEGORIES = [
  {
    name: 'Academic/Exam',
    committeeCode: 'COMM_ACAD',
    defaultPriority: TICKET_PRIORITIES.MEDIUM,
    description:
      'Academic curriculum, internal marks, exams, and attendance grievances.',
  },
  {
    name: 'General',
    committeeCode: 'COMM_GEN',
    defaultPriority: TICKET_PRIORITIES.MEDIUM,
    description: 'Hostel, campus facilities, library, transport, and general issues.',
  },
  {
    name: 'Ragging',
    committeeCode: 'COMM_RAG',
    defaultPriority: TICKET_PRIORITIES.URGENT,
    description: 'Zero-tolerance complaints involving ragging, bullying, or safety threats.',
  },
  {
    name: 'Accounts',
    committeeCode: 'COMM_ACC',
    defaultPriority: TICKET_PRIORITIES.MEDIUM,
    description: 'Fee receipts, scholarship delays, caution deposits, and fine disputes.',
  },
];

const ADMIN_SKIP_MESSAGE = 'Admin account already exists. Skipping creation.';
const SEED_AUDIT_SOURCE = 'seed:init';
const LOGGER_PLACEHOLDER_SECRET =
  'seed-init-internal-logger-only-secret-0123456789abcdef';

function readSeedEnv(env = process.env) {
  const mongoUri = String(env.MONGO_URI || '').trim();
  const adminEmail = String(env.ADMIN_EMAIL || '')
    .trim()
    .toLowerCase();
  const adminPassword = env.ADMIN_INITIAL_PASSWORD;

  const missing = [];
  if (!mongoUri) missing.push('MONGO_URI');
  if (!adminEmail) missing.push('ADMIN_EMAIL');
  if (!adminPassword) missing.push('ADMIN_INITIAL_PASSWORD');

  if (missing.length > 0) {
    throw new Error(
      `MONGO_URI, ADMIN_EMAIL, and ADMIN_INITIAL_PASSWORD must be set in .env ` +
        `(missing: ${missing.join(', ')}).`
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }

  assertPasswordPolicy(adminPassword);

  const rawName = String(env.ADMIN_FULL_NAME || '').trim();

  return {
    mongoUri,
    adminEmail,
    adminPassword,
    adminName: rawName || 'System Administrator',
  };
}

/**
 * The audit module imports the shared logger, which in turn imports the
 * runtime env validator. That validator requires JWT_SECRET even though the
 * seed never signs a token. Supply a process-local placeholder so the seed can
 * run with only its documented three variables; nothing is persisted and no
 * JWT is ever produced.
 */
function loadAuditModule(env, config) {
  if (!process.env.MONGO_URI) process.env.MONGO_URI = config.mongoUri;
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = env.JWT_SECRET || LOGGER_PLACEHOLDER_SECRET;
  }
  return require('../modules/audit');
}

async function seedCommittees() {
  const committeeIdByCode = {};

  for (const item of COMMITTEES) {
    const doc = await catalog.upsertCommittee(item);
    committeeIdByCode[doc.code] = doc._id;
    console.log(`[Committee Ready] ${doc.code} -> ${doc._id}`);
  }

  return committeeIdByCode;
}

async function seedCategories(committeeIdByCode) {
  for (const item of CATEGORIES) {
    const committeeId = committeeIdByCode[item.committeeCode];
    const doc = await catalog.upsertCategory({
      name: item.name,
      description: item.description,
      committeeId,
      defaultPriority: item.defaultPriority,
      isActive: true,
    });
    console.log(`[Category Ready] ${doc.name} -> Committee ${item.committeeCode}`);
  }
}

async function seedAdmin(env, config) {
  const existingAdmin = await users.findFirstAdmin();
  const emailOwner = await users.findByEmail(config.adminEmail);

  // Ticket rule: refuse to silently skip when the configured admin email is
  // occupied by a non-admin and no administrator exists yet.
  if (emailOwner && emailOwner.role !== ROLES.ADMIN && !existingAdmin) {
    throw new Error(
      `A non-admin user already exists with ADMIN_EMAIL (${config.adminEmail}); ` +
        'refusing to provision an administrator. Resolve the email conflict and re-run.'
    );
  }

  if (existingAdmin) {
    console.log(ADMIN_SKIP_MESSAGE);
    return false;
  }

  const adminUser = await users.createUser({
    name: config.adminName,
    email: config.adminEmail,
    password: config.adminPassword,
    role: ROLES.ADMIN,
    designation: 'System Administrator',
    committeeIds: [],
    isActive: true,
    mustChangePassword: true,
    tokenVersion: 0,
  });

  const audit = loadAuditModule(env, config);
  await audit.record({
    actor: adminUser,
    actorRole: ROLES.ADMIN,
    action: 'USER_CREATED',
    targetType: 'USER',
    targetId: adminUser._id,
    after: adminUser,
    metadata: { source: SEED_AUDIT_SOURCE, role: ROLES.ADMIN },
  });

  console.log(`[Admin Created] ${adminUser.email} (mustChangePassword: true)`);
  return true;
}

/**
 * Run the idempotent seed.
 *
 * If Mongoose is already connected (test harness), the existing connection is
 * reused. Otherwise a connection is opened and always closed before resolving
 * or rejecting.
 *
 * @param {object} [env] environment-like object (defaults to process.env)
 * @returns {Promise<{committees: number, categories: number, adminCreated: boolean}>}
 */
async function runSeed(env = process.env) {
  const config = readSeedEnv(env);
  let ownsConnection = false;

  try {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(config.mongoUri);
      ownsConnection = true;
    }

    // Ensure the unique indexes exist before any upsert (ticket requirement).
    // Models are registered by the module imports above; using the Mongoose
    // registry avoids reaching into another module's model file (ADD D-10).
    await Promise.all([
      mongoose.model('Committee').syncIndexes(),
      mongoose.model('Category').syncIndexes(),
      mongoose.model('User').syncIndexes(),
    ]);

    const committeeIdByCode = await seedCommittees();
    await seedCategories(committeeIdByCode);
    const adminCreated = await seedAdmin(env, config);

    console.log('Database bootstrap completed successfully.');

    return {
      committees: COMMITTEES.length,
      categories: CATEGORIES.length,
      adminCreated,
    };
  } finally {
    if (ownsConnection) {
      try {
        await mongoose.disconnect();
      } catch (disconnectError) {
        console.error(`Database disconnect failed: ${disconnectError.message}`);
      }
    }
  }
}

if (require.main === module) {
  runSeed().then(
    () => process.exit(0),
    (error) => {
      console.error(`Database bootstrap failed: ${error.message}`);
      process.exit(1);
    }
  );
}

module.exports = {
  runSeed,
  COMMITTEES,
  CATEGORIES,
  ADMIN_SKIP_MESSAGE,
};
