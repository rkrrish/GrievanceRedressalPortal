/**
 * Immutability plugin for append-only collections (ADD D-08).
 *
 * Attach with `schema.plugin(enforceImmutability)` to any schema that must be
 * append-only. Every mutation path Mongoose exposes is blocked with a
 * 409 `IMMUTABLE_RECORD` error:
 *
 *   - query middleware: updateOne, updateMany, findOneAndUpdate,
 *     findOneAndReplace, replaceOne, deleteOne, deleteMany,
 *     findOneAndDelete
 *   - document middleware: save() on an existing document, updateOne(),
 *     deleteOne()
 *   - bulkWrite() when any operation is not an insert
 *
 * `create()` and `insertMany()` stay available.
 *
 * Options: `{ message }` optionally overrides the ImmutableRecordError text.
 */
const { ImmutableRecordError } = require('./AppError');

const QUERY_MUTATION_HOOKS = Object.freeze([
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'findOneAndReplace',
  'replaceOne',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
]);

const ALLOWED_BULK_OPERATIONS = new Set(['insertOne', 'insertMany']);

function containsNonInsertOperation(operations) {
  if (!Array.isArray(operations)) return true;

  return operations.some((operation) => {
    if (!operation || typeof operation !== 'object') return true;
    return !Object.keys(operation).every((key) => ALLOWED_BULK_OPERATIONS.has(key));
  });
}

function enforceImmutability(schema, options = {}) {
  const makeError = () =>
    options.message ? new ImmutableRecordError(options.message) : new ImmutableRecordError();

  const blockMutation = function blockMutation(next) {
    return next(makeError());
  };

  for (const hook of QUERY_MUTATION_HOOKS) {
    schema.pre(hook, blockMutation);
  }

  // Mongoose passes bulkWrite operations as the first argument after `next`
  // (model.js: hooks.execPre('bulkWrite', Model, [ops, options], ...)).
  schema.pre('bulkWrite', function bulkWriteGuard(next, operations) {
    if (containsNonInsertOperation(operations)) {
      return next(makeError());
    }
    return next();
  });

  // Existing documents must never be saved again.
  schema.pre('save', function saveGuard(next) {
    if (this.isNew) return next();
    return next(makeError());
  });

  // Document-level paths are distinct from query middleware.
  schema.pre('updateOne', { document: true, query: false }, blockMutation);
  schema.pre('deleteOne', { document: true, query: false }, blockMutation);

  return schema;
}

module.exports = enforceImmutability;
module.exports.enforceImmutability = enforceImmutability;
module.exports.QUERY_MUTATION_HOOKS = QUERY_MUTATION_HOOKS;
