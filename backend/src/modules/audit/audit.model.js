/**
 * AuditLog model (spec 02 §2.2.10, ADD D-05/D-06/D-08/D-18).
 *
 * Append-only: the shared immutability plugin rejects every update/delete
 * path with 409 IMMUTABLE_RECORD. Indexes are declared exactly once (D-07):
 * single-field indexes at field level, compound indexes via schema.index().
 */
const mongoose = require('mongoose');
const { AUDIT_ACTION_VALUES } = require('../../constants/auditActions');
const { ROLE_VALUES } = require('../../constants/roles');
const enforceImmutability = require('../../shared/enforceImmutability');

const AUDIT_TARGET_TYPES = Object.freeze([
  'USER',
  'TICKET',
  'COMMITTEE',
  'CATEGORY',
  'ATTACHMENT',
  'AUTH',
]);

const AUDIT_ACTOR_ROLES = Object.freeze([...ROLE_VALUES, 'SYSTEM']);

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    actorRole: {
      type: String,
      enum: AUDIT_ACTOR_ROLES,
      default: 'SYSTEM',
    },
    action: {
      type: String,
      required: true,
      enum: AUDIT_ACTION_VALUES,
    },
    targetType: {
      type: String,
      required: true,
      enum: AUDIT_TARGET_TYPES,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    beforeState: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    afterState: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    ipAddress: {
      type: String,
      default: null,
    },
    userAgent: {
      type: String,
      default: null,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Compound indexes only (D-07). `action` intentionally has no field-level
// index because the {action, createdAt} compound covers those queries.
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

auditLogSchema.plugin(enforceImmutability);

const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);

module.exports = {
  AuditLog,
  AUDIT_TARGET_TYPES,
  AUDIT_ACTOR_ROLES,
  auditLogSchema,
};
