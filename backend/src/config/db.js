/**
 * MongoDB connection helper (used by `server.js`, the seed script and tests).
 * Not imported by `app.js`, so Supertest tests can run without a live database
 * unless they explicitly start the in-memory helper.
 */
const mongoose = require('mongoose');
const env = require('./env');
const logger = require('../shared/logger');

async function connectDb(uri = env.MONGO_URI, options = {}) {
  const connection = await mongoose.connect(uri, {
    autoIndex: env.NODE_ENV !== 'production',
    ...options,
  });
  logger.info('MongoDB connected', { database: connection.connection.name });
  return connection;
}

async function disconnectDb() {
  await mongoose.disconnect();
  logger.info('MongoDB disconnected');
}

function connectionState() {
  return mongoose.connection.readyState;
}

module.exports = {
  connectDb,
  disconnectDb,
  connectionState,
};
