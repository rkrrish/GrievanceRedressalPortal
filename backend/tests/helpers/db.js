/**
 * In-memory MongoDB harness for backend integration tests.
 *
 * Usage:
 *   const { startTestDb, stopTestDb, clearTestDb } = require('./helpers/db');
 *   beforeAll(startTestDb);
 *   afterEach(clearTestDb);
 *   afterAll(stopTestDb);
 *
 * Prefers the system mongod binary when present (fast, offline-friendly),
 * otherwise mongodb-memory-server downloads a compatible binary.
 */
const fs = require('fs');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod = null;

function binaryOptions() {
  if (process.env.MONGOMS_SYSTEM_BINARY) {
    return { systemBinary: process.env.MONGOMS_SYSTEM_BINARY };
  }
  if (fs.existsSync('/usr/bin/mongod')) {
    return { systemBinary: '/usr/bin/mongod' };
  }
  return undefined;
}

async function startTestDb() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!mongod) {
    mongod = await MongoMemoryServer.create({ binary: binaryOptions() });
  }

  await mongoose.connect(mongod.getUri());
  return mongoose.connection;
}

async function stopTestDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

async function clearTestDb() {
  if (mongoose.connection.readyState !== 1) return;
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

function getTestDbUri() {
  if (!mongod) {
    throw new Error('Test database has not been started. Call startTestDb() first.');
  }
  return mongod.getUri();
}

module.exports = {
  startTestDb,
  stopTestDb,
  clearTestDb,
  getTestDbUri,
};
