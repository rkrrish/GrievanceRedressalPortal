const mongoose = require('mongoose');
const { startTestDb, stopTestDb, clearTestDb, getTestDbUri } = require('../helpers/db');

describe('BE-00 test harness', () => {
  afterAll(stopTestDb);

  test('AC-8: Jest can start, ping and stop an in-memory MongoDB', async () => {
    const connection = await startTestDb();

    expect(connection.readyState).toBe(1);
    expect(getTestDbUri()).toMatch(/^mongodb:\/\//);

    const ping = await mongoose.connection.db.admin().ping();
    expect(ping.ok).toBe(1);

    await clearTestDb();
  });
});
