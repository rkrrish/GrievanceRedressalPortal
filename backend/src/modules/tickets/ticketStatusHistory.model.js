/**
 * TicketStatusHistory model (spec 02 §2.2.8, ADD D-06/D-08).
 *
 * Append-only: the shared immutability plugin blocks every update/delete path.
 * `changedById` is nullable (D-06) so system events — auto-close — can write a
 * row with `changedById: null` and `changedByRole: 'SYSTEM'`.
 */
const mongoose = require('mongoose');
const { TICKET_STATUS_VALUES } = require('../../constants/ticketStatus');
const { ROLE_VALUES } = require('../../constants/roles');
const enforceImmutability = require('../../shared/enforceImmutability');

const HISTORY_ACTOR_ROLES = Object.freeze([...ROLE_VALUES, 'SYSTEM']);

const ticketStatusHistorySchema = new mongoose.Schema(
  {
    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
      index: true,
    },
    fromStatus: {
      type: String,
      enum: TICKET_STATUS_VALUES,
      default: null,
    },
    toStatus: {
      type: String,
      required: true,
      enum: TICKET_STATUS_VALUES,
    },
    changedById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    changedByRole: {
      type: String,
      required: true,
      enum: HISTORY_ACTOR_ROLES,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Compound index only (D-07); `ticketId` also has a field-level index per 02.
ticketStatusHistorySchema.index({ ticketId: 1, createdAt: 1 });

ticketStatusHistorySchema.plugin(enforceImmutability);

const TicketStatusHistory =
  mongoose.models.TicketStatusHistory ||
  mongoose.model('TicketStatusHistory', ticketStatusHistorySchema);

module.exports = {
  TicketStatusHistory,
  ticketStatusHistorySchema,
  HISTORY_ACTOR_ROLES,
};
