# 5. Idempotent Database Bootstrap & Seed Specification
## Resolve-with-0 — Grievance Redressal Portal

---

## 5.1 Purpose & Execution Contract

Because self-registration is disabled and user accounts are manually provisioned by the System Administrator, the backend must include a **one-time, idempotent bootstrap script** (`npm run seed:init`) to initialize the database before first launch.

### Core Requirements
* **Idempotency:** Running `npm run seed:init` multiple times must **never** create duplicate committees, categories, or administrator accounts. All write operations must use atomic `findOneAndUpdate(..., { upsert: true, new: true })` or existence checks.
* **No Demo Clutter:** Do not create dummy students, fake tickets, or hardcoded passwords. Only the 4 mandatory committees, 4 default categories, and 1 initial System Administrator account are created.
* **Environment-Driven Credentials:** Administrator credentials must be read strictly from `.env` (`ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD`, `ADMIN_FULL_NAME`). The script must abort with exit code `1` if these variables are missing or invalid.
* **Clean Exit:** The script must explicitly close the Mongoose connection (`await mongoose.disconnect()`) and exit with `process.exit(0)` on success or `process.exit(1)` on error.

---

## 5.2 Required Environment Variables

Add the following variables to `backend/.env` (and document placeholders in `backend/.env.example`):

```env
MONGO_URI=mongodb://localhost:27017/grievance_redressal_db
ADMIN_FULL_NAME=System Administrator
ADMIN_EMAIL=admin@resolve-with-0.edu
ADMIN_INITIAL_PASSWORD=ChangeMe@1234
```

*Note: On first login via `POST /api/v1/auth/login`, the initial administrator account has `mustChangePassword: true` and will be forced to set a permanent password.*

---

## 5.3 Exact Seed Data Specification

### Step 1: 4 Mandatory Committees (`committees` collection)
Upsert each committee using `code` as the unique lookup key:

| `code` (Unique Key) | `name` | `description` | `isActive` |
| :--- | :--- | :--- | :--- |
| `ACAD_EXAM` | Academic & Examination Committee | Handles course registration, grading, exam schedules, attendance, and academic matters. | `true` |
| `GENERAL` | General Grievance Committee | Handles campus infrastructure, hostel, transport, library, IT, and general administration. | `true` |
| `RAGGING` | Anti-Ragging Committee | Handles urgent complaints related to ragging, harassment, bullying, and student safety. | `true` |
| `ACCOUNTS` | Accounts & Finance Committee | Handles tuition fees, scholarships, refunds, fines, and billing discrepancies. | `true` |

### Step 2: 4 Default Categories (`categories` collection)
Resolve each committee's `_id` from Step 1, then upsert each category using `{ name, committeeId }` as the unique compound lookup key:

| `name` | Linked `committee.code` | `defaultPriority` | `description` | `isActive` |
| :--- | :--- | :--- | :--- | :--- |
| `Academic/Exam` | `ACAD_EXAM` | `MEDIUM` | Academic curriculum, internal marks, exams, and attendance grievances. | `true` |
| `General` | `GENERAL` | `MEDIUM` | Hostel, campus facilities, library, transport, and general issues. | `true` |
| `Ragging` | `RAGGING` | `URGENT` | Zero-tolerance complaints involving ragging, bullying, or safety threats. | `true` |
| `Accounts` | `ACCOUNTS` | `MEDIUM` | Fee receipts, scholarship delays, caution deposits, and fine disputes. | `true` |

### Step 3: Initial System Administrator (`users` collection)
1. Check if a user already exists with `email: process.env.ADMIN_EMAIL.toLowerCase().trim()` OR `role: 'ADMIN'`.
2. If an `ADMIN` account already exists, log `"Admin account already exists. Skipping creation."` and do **not** overwrite their password or `tokenVersion`.
3. If no `ADMIN` exists:
   * Validate `ADMIN_INITIAL_PASSWORD` meets the password complexity policy ($\ge 8$ chars, 1 uppercase, 1 lowercase, 1 number, 1 special character).
   * Hash `ADMIN_INITIAL_PASSWORD` using `bcryptjs` with `12` salt rounds.
   * Insert the administrator document:
     ```javascript
     {
       fullName: process.env.ADMIN_FULL_NAME || 'System Administrator',
       email: process.env.ADMIN_EMAIL.toLowerCase().trim(),
       passwordHash: hashedPassword,
       role: 'ADMIN',
       designation: 'System Administrator',
       committeeIds: [],
       canSubmitTickets: false,
       isActive: true,
       mustChangePassword: true,
       tokenVersion: 0
     }
     ```
   * Insert a corresponding `AUDIT_LOG` entry (`action: 'USER_CREATED'`, `actorId: admin._id`, `actorRole: 'ADMIN'`, `targetType: 'USER'`, `targetId: admin._id`, `metadata: { source: 'seed:init' }`).

---

## 5.4 Reference Implementation (`backend/src/scripts/seedInit.js`)

Any implementing agent should place this script at `backend/src/scripts/seedInit.js` and register `"seed:init": "node src/scripts/seedInit.js"` in `backend/package.json`:

```javascript
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const Committee = require('../models/Committee');
const Category = require('../models/Category');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

const COMMITTEES = [
  {
    code: 'ACAD_EXAM',
    name: 'Academic & Examination Committee',
    description: 'Handles course registration, grading, exam schedules, attendance, and academic matters.',
    isActive: true
  },
  {
    code: 'GENERAL',
    name: 'General Grievance Committee',
    description: 'Handles campus infrastructure, hostel, transport, library, IT, and general administration.',
    isActive: true
  },
  {
    code: 'RAGGING',
    name: 'Anti-Ragging Committee',
    description: 'Handles urgent complaints related to ragging, harassment, bullying, and student safety.',
    isActive: true
  },
  {
    code: 'ACCOUNTS',
    name: 'Accounts & Finance Committee',
    description: 'Handles tuition fees, scholarships, refunds, fines, and billing discrepancies.',
    isActive: true
  }
];

const CATEGORIES = [
  {
    name: 'Academic/Exam',
    committeeCode: 'ACAD_EXAM',
    defaultPriority: 'MEDIUM',
    description: 'Academic curriculum, internal marks, exams, and attendance grievances.'
  },
  {
    name: 'General',
    committeeCode: 'GENERAL',
    defaultPriority: 'MEDIUM',
    description: 'Hostel, campus facilities, library, transport, and general issues.'
  },
  {
    name: 'Ragging',
    committeeCode: 'RAGGING',
    defaultPriority: 'URGENT',
    description: 'Zero-tolerance complaints involving ragging, bullying, or safety threats.'
  },
  {
    name: 'Accounts',
    committeeCode: 'ACCOUNTS',
    defaultPriority: 'MEDIUM',
    description: 'Fee receipts, scholarship delays, caution deposits, and fine disputes.'
  }
];

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/;

async function runSeed() {
  const { MONGO_URI, ADMIN_EMAIL, ADMIN_INITIAL_PASSWORD, ADMIN_FULL_NAME } = process.env;

  if (!MONGO_URI || !ADMIN_EMAIL || !ADMIN_INITIAL_PASSWORD) {
    console.error('ERROR: MONGO_URI, ADMIN_EMAIL, and ADMIN_INITIAL_PASSWORD must be set in .env');
    process.exit(1);
  }

  if (!PASSWORD_REGEX.test(ADMIN_INITIAL_PASSWORD)) {
    console.error('ERROR: ADMIN_INITIAL_PASSWORD does not meet complexity requirements.');
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB.');

    // 1. Upsert Committees
    const committeeMap = {};
    for (const item of COMMITTEES) {
      const doc = await Committee.findOneAndUpdate(
        { code: item.code },
        { $set: item },
        { upsert: true, new: true, runValidators: true }
      );
      committeeMap[item.code] = doc._id;
      console.log(`[Committee Ready] ${doc.code} -> ${doc._id}`);
    }

    // 2. Upsert Categories
    for (const cat of CATEGORIES) {
      const committeeId = committeeMap[cat.committeeCode];
      const doc = await Category.findOneAndUpdate(
        { name: cat.name, committeeId },
        {
          $set: {
            name: cat.name,
            committeeId,
            defaultPriority: cat.defaultPriority,
            description: cat.description,
            isActive: true
          }
        },
        { upsert: true, new: true, runValidators: true }
      );
      console.log(`[Category Ready] ${doc.name} -> Committee ${cat.committeeCode}`);
    }

    // 3. Provision Initial System Administrator (Idempotent)
    const normalizedEmail = ADMIN_EMAIL.toLowerCase().trim();
    const existingAdmin = await User.findOne({
      $or: [{ email: normalizedEmail }, { role: 'ADMIN' }]
    });

    if (existingAdmin) {
      console.log(`[Admin Skipped] Existing administrator found: ${existingAdmin.email}`);
    } else {
      const passwordHash = await bcrypt.hash(ADMIN_INITIAL_PASSWORD, 12);
      const adminUser = await User.create({
        fullName: (ADMIN_FULL_NAME || 'System Administrator').trim(),
        email: normalizedEmail,
        passwordHash,
        role: 'ADMIN',
        designation: 'System Administrator',
        committeeIds: [],
        canSubmitTickets: false,
        isActive: true,
        mustChangePassword: true,
        tokenVersion: 0
      });

      await AuditLog.create({
        actorId: adminUser._id,
        actorRole: 'ADMIN',
        action: 'USER_CREATED',
        targetType: 'USER',
        targetId: adminUser._id,
        metadata: { source: 'seed:init', role: 'ADMIN' }
      });

      console.log(`[Admin Created] ${adminUser.email} (mustChangePassword: true)`);
    }

    console.log('Database bootstrap completed successfully.');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Database bootstrap failed:', err);
    await mongoose.disconnect();
    process.exit(1);
  }
}

runSeed();
```