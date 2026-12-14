/**
 * Counter model (spec 02 §2.2.4, ADD D-22).
 *
 * A single atomic `$inc` on `_id = "ticket_<UTC year>"` produces the numeric
 * part of `GRV-<year>-<seq>`. Gaps are acceptable; duplicates are not.
 */
const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

module.exports = {
  Counter,
  counterSchema,
};
