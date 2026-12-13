# 2. MongoDB Database Schema & Data Modeling Specification
## College Student Grievance Redressal System

---

## 2.1 Data Modeling Strategy

* **Referenced Data Architecture:** Core transactional records (`TicketMessages`, `TicketStatusHistory`, `TicketAssignments`, and `Attachments`) are stored in **separate collections** referencing `tickets._id` via `ticketId`. This avoids MongoDB's 16 MB document limit, enables clean pagination, and simplifies role-based query filtering (e.g., excluding internal notes for complainants at the database query level).
* **Atomic Ticket Reference Counter:** A dedicated `Counters` collection ensures race-free sequential generation of human-readable grievance IDs (`GRV-2026-00001`).
* **Immutability Enforcement:** Historical records (`AuditLogs` and `TicketStatusHistory`) are strictly append-only, protected at both the Mongoose schema middleware level and the API routing layer.

---

## 2.2 Collection Schemas

### 2.2.1 `users` Collection
Stores all system actors (Students, Faculty/Staff, Committee Members, and Administrators).

```javascript
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: {
    type: String,
    required: true,
    enum: ['STUDENT', 'FACULTY_STAFF', 'COMMITTEE_STUDENT', 'COMMITTEE_FACULTY', 'ADMIN']
  },
  designation: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80 // e.g., "Student", "Assistant Professor", "Administrative Officer", "Lab Staff"
  },
  department: { type: String, trim: true, maxlength: 100, default: null },
  institutionalId: { type: String, trim: true, maxlength: 50, default: null }, // Roll No / Employee ID
  phone: { type: String, trim: true, maxlength: 20, default: null },
  committeeIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Committee'
  }], // Populated for COMMITTEE_STUDENT and COMMITTEE_FACULTY
  isActive: { type: Boolean, default: true, index: true },
  mustChangePassword: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 },
  lastLoginAt: { type: Date, default: null }
}, { timestamps: true });

// Indexes
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ committeeIds: 1 });
```

---

### 2.2.2 `committees` Collection
Defines the four institutional redressal committees (`Academic/Exam`, `General`, `Ragging`, `Accounts`).

```javascript
const committeeSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    enum: ['COMM_ACAD', 'COMM_GEN', 'COMM_RAG', 'COMM_ACC']
  },
  name: { type: String, required: true, trim: true, unique: true },
  description: { type: String, trim: true, maxlength: 500 },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });
```

---

### 2.2.3 `categories` Collection
Maps grievance categories directly to their governing committee.

```javascript
const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 500 },
  committeeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Committee',
    required: true,
    index: true
  },
  defaultPriority: {
    type: String,
    enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
    default: 'MEDIUM'
  },
  isActive: { type: Boolean, default: true, index: true }
}, { timestamps: true });
```

---

### 2.2.4 `counters` Collection
Provides atomic sequential increments for human-readable ticket numbers.

```javascript
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // e.g., "ticket_2026"
  seq: { type: Number, default: 0 }
});

// Atomic Helper:
// Counter.findByIdAndUpdate(`ticket_${year}`, { $inc: { seq: 1 } }, { new: true, upsert: true })
// Produces: GRV-2026-00001
```

---

### 2.2.5 `tickets` Collection
Stores core grievance metadata, current workflow state, resolution details, and post-resolution feedback.

```javascript
const ticketSchema = new mongoose.Schema({
  ticketNumber: { type: String, required: true, unique: true }, // e.g., "GRV-2026-00001"
  subject: { type: String, required: true, trim: true, minlength: 10, maxlength: 150 },
  description: { type: String, required: true, trim: true, minlength: 20, maxlength: 5000 },
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true,
    index: true
  },
  committeeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Committee',
    required: true,
    index: true
  }, // Derived server-side from categoryId
  requesterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  currentAssigneeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true
  },
  status: {
    type: String,
    required: true,
    enum: [
      'OPEN',
      'UNDER_REVIEW',
      'ASSIGNED',
      'IN_PROGRESS',
      'WAITING_FOR_INFORMATION',
      'RESOLVED',
      'CLOSED',
      'REOPENED'
    ],
    default: 'OPEN',
    index: true
  },
  priority: {
    type: String,
    required: true,
    enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
    default: 'MEDIUM',
    index: true
  },
  resolutionSummary: { type: String, trim: true, maxlength: 3000, default: null },
  resolvedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resolvedAt: { type: Date, default: null },
  closedAt: { type: Date, default: null },
  reopenCount: { type: Number, default: 0, min: 0 },
  feedback: {
    rating: { type: Number, min: 1, max: 5, default: null },
    comment: { type: String, trim: true, maxlength: 1000, default: null },
    submittedAt: { type: Date, default: null }
  }
}, { timestamps: true });

// Compound Indexes for Role-Scoped Queries
ticketSchema.index({ requesterId: 1, status: 1, createdAt: -1 });
ticketSchema.index({ committeeId: 1, status: 1, priority: -1, createdAt: -1 });
ticketSchema.index({ currentAssigneeId: 1, status: 1, createdAt: -1 });
ticketSchema.index({ ticketNumber: 1 }, { unique: true });
```

---

### 2.2.6 `ticketmessages` Collection (Referenced)
Stores all public replies and internal committee notes linked to a ticket.

```javascript
const ticketMessageSchema = new mongoose.Schema({
  ticketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ticket',
    required: true,
    index: true
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  senderRole: {
    type: String,
    required: true,
    enum: ['STUDENT', 'FACULTY_STAFF', 'COMMITTEE_STUDENT', 'COMMITTEE_FACULTY', 'ADMIN']
  },
  body: { type: String, required: true, trim: true, minlength: 1, maxlength: 4000 },
  isInternal: { type: Boolean, required: true, default: false, index: true }
}, { timestamps: { createdAt: true, updatedAt: false } });

ticketMessageSchema.index({ ticketId: 1, isInternal: 1, createdAt: 1 });
```

---

### 2.2.7 `ticketassignments` Collection (Referenced)
Maintains a complete history of committee member assignments and reassignments for a ticket.

```javascript
const ticketAssignmentSchema = new mongoose.Schema({
  ticketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ticket',
    required: true,
    index: true
  },
  assignedToId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  assignedById: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  note: { type: String, trim: true, maxlength: 500, default: null }
}, { timestamps: { createdAt: true, updatedAt: false } });

ticketAssignmentSchema.index({ ticketId: 1, createdAt: -1 });
```

---

### 2.2.8 `ticketstatushistories` Collection (Referenced & Immutable)
Records every state transition on a ticket.

```javascript
const ticketStatusHistorySchema = new mongoose.Schema({
  ticketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ticket',
    required: true,
    index: true
  },
  fromStatus: { type: String, default: null }, // null on initial creation
  toStatus: { type: String, required: true },
  changedById: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  changedByRole: { type: String, required: true },
  reason: { type: String, trim: true, maxlength: 1000, default: null }
}, { timestamps: { createdAt: true, updatedAt: false } });

ticketStatusHistorySchema.index({ ticketId: 1, createdAt: 1 });
```

---

### 2.2.9 `attachments` Collection (Referenced)
Stores metadata for files saved on local disk, associated with a ticket and optionally a specific message.

```javascript
const attachmentSchema = new mongoose.Schema({
  ticketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ticket',
    required: true,
    index: true
  },
  messageId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TicketMessage',
    default: null
  },
  uploadedById: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  originalName: { type: String, required: true, trim: true, maxlength: 255 },
  storedName: { type: String, required: true, unique: true }, // UUID filename on disk
  storagePath: { type: String, required: true, select: false }, // Relative path inside UPLOAD_DIR
  mimeType: {
    type: String,
    required: true,
    enum: ['application/pdf', 'image/jpeg', 'image/png']
  },
  sizeBytes: { type: Number, required: true, max: 5242880 }, // 5 MB max
  isInternal: { type: Boolean, default: false } // True if uploaded with an internal committee note
}, { timestamps: { createdAt: true, updatedAt: false } });
```

---

### 2.2.10 `auditlogs` Collection (Immutable)
System-wide tamper-evident audit trail for security, administrative, and workflow operations.

```javascript
const auditLogSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  actorRole: { type: String, default: 'SYSTEM' },
  action: {
    type: String,
    required: true,
    index: true
    // e.g., 'AUTH_LOGIN_SUCCESS', 'AUTH_LOGIN_FAILED', 'AUTH_PASSWORD_CHANGED',
    // 'USER_CREATED', 'USER_UPDATED', 'USER_DEACTIVATED',
    // 'TICKET_CREATED', 'TICKET_ASSIGNED', 'TICKET_STATUS_CHANGED', 'TICKET_PRIORITY_CHANGED'
  },
  targetType: {
    type: String,
    required: true,
    enum: ['USER', 'TICKET', 'COMMITTEE', 'CATEGORY', 'ATTACHMENT', 'AUTH']
  },
  targetId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  beforeState: { type: mongoose.Schema.Types.Mixed, default: null },
  afterState: { type: mongoose.Schema.Types.Mixed, default: null },
  ipAddress: { type: String, default: null },
  userAgent: { type: String, default: null }
}, { timestamps: { createdAt: true, updatedAt: false } });

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
```

---

## 2.3 Immutability Enforcement Mechanism

To guarantee that historical records (`AuditLogs`, `TicketStatusHistory`, `TicketAssignments`, and `TicketMessages`) cannot be altered or deleted—even by a System Administrator—the backend enforces immutability at **three layers**:

1. **Mongoose Query & Document Middleware Hooks:**
   All append-only schemas attach pre-hooks blocking mutation and deletion operations:
   ```javascript
   const blockMutation = function (next) {
     return next(new Error('IMMUTABLE_RECORD: Modification or deletion of historical records is prohibited.'));
   };

   const immutableHooks = [
     'updateOne', 'updateMany', 'findOneAndUpdate',
     'deleteOne', 'deleteMany', 'findOneAndDelete', 'replaceOne'
   ];

   immutableHooks.forEach((hook) => {
     auditLogSchema.pre(hook, blockMutation);
     ticketStatusHistorySchema.pre(hook, blockMutation);
     ticketAssignmentSchema.pre(hook, blockMutation);
     ticketMessageSchema.pre(hook, blockMutation);
   });
   ```
2. **API Route Absence:** No `PUT`, `PATCH`, or `DELETE` endpoints exist for `/api/v1/admin/audit-logs`, `/api/v1/tickets/:ticketId/history`, or `/api/v1/tickets/:ticketId/messages`.
3. **Database User Privileges (Production Hardening):** The MongoDB application user is granted only `insert` and `find` privileges on the `auditlogs` and `ticketstatushistories` collections.