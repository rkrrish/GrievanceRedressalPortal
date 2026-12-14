/**
 * Category model (spec 02 §2.2.3, ADD D-07).
 *
 * A category maps directly to its governing committee. Single-field indexes
 * are declared once at field level (D-07).
 */
const mongoose = require('mongoose');
const { TICKET_PRIORITY_VALUES, TICKET_PRIORITIES } = require('../../constants/ticketStatus');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    committeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Committee',
      required: true,
      index: true,
    },
    defaultPriority: {
      type: String,
      enum: TICKET_PRIORITY_VALUES,
      default: TICKET_PRIORITIES.MEDIUM,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

const Category = mongoose.models.Category || mongoose.model('Category', categorySchema);

module.exports = {
  Category,
  categorySchema,
};
