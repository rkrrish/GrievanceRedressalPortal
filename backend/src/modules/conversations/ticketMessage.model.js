/**
 * TicketMessage model (spec 02 §2.2.6, ADD D-08/D-19/D-20).
 *
 * Public replies and internal committee notes are stored in their own
 * collection so complainant visibility can be filtered at the database query
 * level (`isInternal: false`) instead of after serialization (D-19).
 *
 * Append-only: the shared immutability plugin blocks every update/delete path
 * (D-08). `senderRole` is stored at post time so the actor history survives a
 * later role change.
 */
const mongoose = require('mongoose');
const { ROLE_VALUES } = require('../../constants/roles');
const enforceImmutability = require('../../shared/enforceImmutability');

const ticketMessageSchema = new mongoose.Schema(
  {
    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
      index: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    senderRole: {
      type: String,
      required: true,
      enum: ROLE_VALUES,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 4000,
    },
    isInternal: {
      type: Boolean,
      required: true,
      default: false,
      index: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Compound index only (D-07); `ticketId`/`isInternal` also have field indexes.
ticketMessageSchema.index({ ticketId: 1, isInternal: 1, createdAt: 1 });

ticketMessageSchema.plugin(enforceImmutability);

const TicketMessage =
  mongoose.models.TicketMessage || mongoose.model('TicketMessage', ticketMessageSchema);

module.exports = {
  TicketMessage,
  ticketMessageSchema,
};
