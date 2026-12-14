/**
 * Ticket model (spec 02 §2.2.5, ADD D-07/D-14/D-15/D-27).
 *
 * `committeeId` is always derived server-side from the category — clients can
 * never choose it. Single-field indexes are declared once at field level and
 * `schema.index()` is used only for compound indexes (D-07), so the spec's
 * redundant `ticketSchema.index({ ticketNumber: 1 })` is intentionally absent.
 *
 * Tickets are mutable (D-08) — only the history/audit/message/assignment
 * collections are append-only.
 */
const mongoose = require('mongoose');
const {
  TICKET_STATUSES,
  TICKET_STATUS_VALUES,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_VALUES,
} = require('../../constants/ticketStatus');

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 150,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 5000,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    committeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Committee',
      required: true,
      index: true,
    },
    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    currentAssigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    status: {
      type: String,
      required: true,
      enum: TICKET_STATUS_VALUES,
      default: TICKET_STATUSES.OPEN,
      index: true,
    },
    priority: {
      type: String,
      required: true,
      enum: TICKET_PRIORITY_VALUES,
      default: TICKET_PRIORITIES.MEDIUM,
      index: true,
    },
    resolutionSummary: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: null,
    },
    resolvedById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    reopenCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    feedback: {
      rating: { type: Number, min: 1, max: 5, default: null },
      comment: { type: String, trim: true, maxlength: 1000, default: null },
      submittedAt: { type: Date, default: null },
    },
    // D-27: default list sort and the UI "Updated" column read this field.
    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Compound indexes only (D-07); ticketNumber unique lives on the field above.
ticketSchema.index({ requesterId: 1, status: 1, createdAt: -1 });
ticketSchema.index({ committeeId: 1, status: 1, priority: -1, createdAt: -1 });
ticketSchema.index({ currentAssigneeId: 1, status: 1, createdAt: -1 });

const Ticket = mongoose.models.Ticket || mongoose.model('Ticket', ticketSchema);

module.exports = {
  Ticket,
  ticketSchema,
};
