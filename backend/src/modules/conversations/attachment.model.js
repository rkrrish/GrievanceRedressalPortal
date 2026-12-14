/**
 * Attachment model (spec 02 §2.2.9, ADD D-08/D-20).
 *
 * Files live on local disk outside any public folder; this collection stores
 * metadata only. `storagePath` is `select:false` so a normal read can never leak
 * the on-disk location to a DTO by accident. Attachment is intentionally NOT
 * immutable (D-08): an upload that fails its audit/DB step may be cleaned up.
 */
const mongoose = require('mongoose');
const env = require('../../config/env');
const { ALLOWED_MIME_TYPES } = require('./fileSignature');

const attachmentSchema = new mongoose.Schema(
  {
    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
      index: true,
    },
    messageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TicketMessage',
      default: null,
    },
    uploadedById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    storedName: {
      type: String,
      required: true,
      unique: true,
    },
    storagePath: {
      type: String,
      required: true,
      select: false,
    },
    mimeType: {
      type: String,
      required: true,
      enum: ALLOWED_MIME_TYPES,
    },
    sizeBytes: {
      type: Number,
      required: true,
      max: env.MAX_FILE_SIZE_BYTES,
    },
    isInternal: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const Attachment =
  mongoose.models.Attachment || mongoose.model('Attachment', attachmentSchema);

module.exports = {
  Attachment,
  attachmentSchema,
};
