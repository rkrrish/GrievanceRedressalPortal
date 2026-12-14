/**
 * TicketAssignment model (spec 02 §2.2.7, ADD D-08/D-09).
 *
 * Complete history of committee-member assignments/reassignments: rows are
 * only ever appended, never updated (the shared immutability plugin blocks
 * every update/delete path). The ticket's `currentAssigneeId` is the mutable
 * pointer; this collection is the audit trail behind it.
 */
const mongoose = require('mongoose');
const enforceImmutability = require('../../shared/enforceImmutability');

const ticketAssignmentSchema = new mongoose.Schema(
  {
    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
      index: true,
    },
    assignedToId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Compound index only (D-07); `ticketId` also has a field-level index per 02.
ticketAssignmentSchema.index({ ticketId: 1, createdAt: -1 });

ticketAssignmentSchema.plugin(enforceImmutability);

const TicketAssignment =
  mongoose.models.TicketAssignment ||
  mongoose.model('TicketAssignment', ticketAssignmentSchema);

module.exports = {
  TicketAssignment,
  ticketAssignmentSchema,
};
