/**
 * User model (spec 02 §2.2.1, ADD D-04/D-07/D-17).
 *
 * Canonical field set from D-04 — `fullName` and `canSubmitTickets` do not
 * exist. Single-field indexes are declared once at field level; schema.index()
 * is reserved for compound indexes (D-07).
 */
const mongoose = require('mongoose');
const { ROLE_VALUES } = require('../../constants/roles');

// D-17: letters (any script), spaces, dots, apostrophes and hyphens; 2–100.
const NAME_PATTERN = /^[\p{L}\p{M}\s.'-]{2,100}$/u;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
      match: [NAME_PATTERN, 'Name may contain letters, spaces, dots, apostrophes and hyphens only.'],
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 150,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      required: true,
      enum: ROLE_VALUES,
    },
    designation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    department: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },
    institutionalId: {
      type: String,
      trim: true,
      maxlength: 50,
      default: null,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
      default: null,
    },
    committeeIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Committee',
        index: true,
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    mustChangePassword: {
      type: Boolean,
      default: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Compound index only (D-07); single-field indexes live on the fields above.
userSchema.index({ role: 1, isActive: 1 });

const User = mongoose.models.User || mongoose.model('User', userSchema);

module.exports = {
  User,
  userSchema,
  NAME_PATTERN,
};
