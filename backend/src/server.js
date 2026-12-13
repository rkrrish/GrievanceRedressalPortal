/**
 * Entry point: connect to MongoDB, then listen. Kept separate from app.js so
 * tests can import the Express app without opening a socket or a database.
 */
const env = require('./config/env');
const app = require('./app');
const { connectDb, disconnectDb } = require('./config/db');
const logger = require('./shared/logger');

async function start() {
  await connectDb();
  const server = app.listen(env.PORT, () => {
    logger.info('API listening', {
      port: env.PORT,
      environment: env.NODE_ENV,
      health: `http://localhost:${env.PORT}/api/health`,
    });
  });

  const shutdown = (signal) => {
    logger.info('Shutting down', { signal });
    server.close(async () => {
      try {
        await disconnectDb();
      } finally {
        process.exit(0);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (require.main === module) {
  start().catch((error) => {
    logger.error('Failed to start API', { error });
    process.exit(1);
  });
}

module.exports = { start };
