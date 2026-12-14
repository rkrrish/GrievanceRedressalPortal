/**
 * Committee model (spec 02 §2.2.2, ADD D-03/D-07).
 *
 * Codes are the canonical D-03 values. Single-field unique indexes are declared
 * once at field level (D-07).
 */
const mongoose = require('mongoose');

const COMMITTEE_CODES = Object.freeze([
  'COMM_ACAD',
  'COMM_GEN',
  'COMM_RAG',
  'COMM_ACC',
]);

const committeeSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      enum: COMMITTEE_CODES,
    },
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const Committee = mongoose.models.Committee || mongoose.model('Committee', committeeSchema);

module.exports = {
  Committee,
  committeeSchema,
  COMMITTEE_CODES,
};
