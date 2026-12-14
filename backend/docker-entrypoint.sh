#!/bin/sh
# ---------------------------------------------------------------------------
# Container entrypoint.
#
#   1. Wait for MongoDB to accept connections.
#   2. Run the idempotent database seed (committees, categories, first admin).
#   3. Create/sync Mongoose indexes (production mode disables autoIndex).
#   4. Start the API process.
#
# Set RUN_SEED=false to skip seeding (useful when pointing at an already
# seeded external database). Set SYNC_INDEXES=false to skip index syncing.
# ---------------------------------------------------------------------------
set -eu

log() {
  printf '[entrypoint] %s\n' "$*"
}

if [ "${RUN_SEED:-true}" = "true" ]; then
  log "Seeding database (idempotent)..."
  attempt=1
  max_attempts="${SEED_MAX_ATTEMPTS:-15}"
  until node src/scripts/seedInit.js; do
    if [ "$attempt" -ge "$max_attempts" ]; then
      log "Seed failed after ${max_attempts} attempts; giving up."
      exit 1
    fi
    log "Seed attempt ${attempt}/${max_attempts} failed; retrying in ${SEED_RETRY_SECONDS:-3}s..."
    attempt=$((attempt + 1))
    sleep "${SEED_RETRY_SECONDS:-3}"
  done
fi

if [ "${SYNC_INDEXES:-true}" = "true" ]; then
  log "Syncing MongoDB indexes..."
  node - <<'NODE'
const mongoose = require('mongoose');
// Importing the v1 router registers every module/model used by the API.
require('./src/routes/v1');

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  for (const name of mongoose.modelNames()) {
    await mongoose.model(name).syncIndexes();
  }
  await mongoose.disconnect();
  console.log('[entrypoint] MongoDB indexes are in sync.');
}

main().catch((error) => {
  console.error('[entrypoint] Index sync failed:', error.message);
  process.exit(1);
});
NODE
fi

log "Starting API..."
exec "$@"
